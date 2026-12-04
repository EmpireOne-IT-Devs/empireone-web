<?php

namespace Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AccountPendingRegistrationTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'account_pending_testing',
            'database.connections.account_pending_testing' => [
                'driver' => 'sqlite',
                'database' => ':memory:',
                'prefix' => '',
                'foreign_key_constraints' => true,
            ],
        ]);
        DB::purge('account_pending_testing');

        Schema::create('locations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->timestamps();
        });

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name')->nullable();
            $table->string('email')->unique();
            $table->timestamps();
        });

        Schema::create('account_employees', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('employee_id')->nullable();
            $table->string('eogs_email')->nullable();
            $table->timestamps();
        });

        Schema::create('account_personal_information', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('first_name')->nullable();
            $table->string('middle_name')->nullable();
            $table->string('last_name')->nullable();
            $table->timestamps();
        });

        Schema::create('account_pendings', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('location_id')->constrained()->restrictOnDelete();
            $table->string('full_name');
            $table->string('eid');
            $table->string('employee_email');
            $table->string('position');
            $table->string('status')->default('pending');
            $table->foreignId('approved_by_user_id')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('declined_by_user_id')->nullable();
            $table->timestamp('declined_at')->nullable();
            $table->foreignId('user_id')->nullable();
            $table->timestamps();
        });
    }

    public function test_registration_is_saved_as_pending_for_selected_location(): void
    {
        $locationId = DB::table('locations')->insertGetId([
            'name' => 'San Carlos',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $response = $this->postJson('/api/account-pendings', [
            'location_id' => $locationId,
            'full_name' => 'Taylor Example',
            'eid' => 'E1024',
            'employee_email' => 'taylor@example.com',
            'position' => 'Coordinator',
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.location_id', $locationId)
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.location_name', 'San Carlos');

        $this->assertDatabaseHas('account_pendings', [
            'location_id' => $locationId,
            'full_name' => 'Taylor Example',
            'eid' => 'E1024',
            'employee_email' => 'taylor@example.com',
            'position' => 'Coordinator',
        ], 'account_pending_testing');
    }

    public function test_registration_rejects_an_unknown_location(): void
    {
        $response = $this->postJson('/api/account-pendings', [
            'location_id' => 9999,
            'full_name' => 'Taylor Example',
            'eid' => 'E1024',
            'employee_email' => 'taylor@example.com',
            'position' => 'Coordinator',
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['location_id']);

        $this->assertDatabaseCount('account_pendings', 0, 'account_pending_testing');
    }

    public function test_registration_rejects_an_existing_employee_id(): void
    {
        $locationId = $this->createLocation();
        $this->createEmployee('Morgan Employee', 'E1024', 'morgan@example.com');

        $this->assertDuplicateRegistration($locationId, [
            'full_name' => 'Taylor Example',
            'eid' => 'e1024',
            'employee_email' => 'taylor@example.com',
        ]);
    }

    public function test_registration_rejects_an_existing_employee_email(): void
    {
        $locationId = $this->createLocation();
        $this->createEmployee('Morgan Employee', 'E2048', 'morgan@example.com', 'morgan.work@example.com');

        $this->assertDuplicateRegistration($locationId, [
            'full_name' => 'Taylor Example',
            'eid' => 'E1024',
            'employee_email' => 'MORGAN.WORK@example.com',
        ]);
    }

    public function test_registration_rejects_an_email_matching_the_employee_user_account(): void
    {
        $locationId = $this->createLocation();
        $this->createEmployee('Morgan Employee', 'E2048', 'morgan@example.com', 'different-work@example.com');

        $this->assertDuplicateRegistration($locationId, [
            'full_name' => 'Taylor Example',
            'eid' => 'E1024',
            'employee_email' => 'MORGAN@example.com',
        ]);
    }

    public function test_registration_rejects_a_name_matching_employee_personal_information(): void
    {
        $locationId = $this->createLocation();
        $this->createEmployee('Different Display Name', 'E2048', 'morgan@example.com', null, 'Morgan Employee');

        $this->assertDuplicateRegistration($locationId, [
            'full_name' => 'Morgan Employee',
            'eid' => 'E1024',
            'employee_email' => 'new@example.com',
        ]);
    }

    public function test_registration_rejects_a_single_part_name_matching_employee_personal_information(): void
    {
        $locationId = $this->createLocation();
        $this->createEmployee('Different Display Name', 'E2048', 'morgan@example.com', null, 'Madonna');

        $this->assertDuplicateRegistration($locationId, [
            'full_name' => 'madonna',
            'eid' => 'E1024',
            'employee_email' => 'new@example.com',
        ]);
    }

    public function test_registration_rejects_an_existing_full_name_with_case_and_spacing_variations(): void
    {
        $locationId = $this->createLocation();
        $this->createEmployee('Taylor Example', 'E2048', 'taylor@example.com');

        $this->assertDuplicateRegistration($locationId, [
            'full_name' => '  taylor   example ',
            'eid' => 'E1024',
            'employee_email' => 'new@example.com',
        ]);
    }

    public function test_registration_is_allowed_when_employee_details_are_unique(): void
    {
        $locationId = $this->createLocation();
        $this->createEmployee('Morgan Employee', 'E2048', 'morgan@example.com');

        $response = $this->postJson('/api/account-pendings', [
            'location_id' => $locationId,
            'full_name' => 'Taylor Example',
            'eid' => 'E1024',
            'employee_email' => 'taylor@example.com',
            'position' => 'Coordinator',
        ]);

        $response->assertCreated();
        $this->assertDatabaseCount('account_pendings', 1, 'account_pending_testing');
    }

    private function createLocation(): int
    {
        return DB::table('locations')->insertGetId([
            'name' => 'San Carlos',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function createEmployee(
        string $name,
        string $eid,
        string $email,
        ?string $eogsEmail = null,
        ?string $personalName = null,
    ): void {
        $userId = DB::table('users')->insertGetId([
            'name' => $name,
            'email' => $email,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('account_employees')->insert([
            'user_id' => $userId,
            'employee_id' => $eid,
            'eogs_email' => $eogsEmail ?? $email,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        [$firstName, $lastName] = array_pad(explode(' ', $personalName ?? $name, 2), 2, null);
        DB::table('account_personal_information')->insert([
            'user_id' => $userId,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function assertDuplicateRegistration(int $locationId, array $details): void
    {
        $response = $this->postJson('/api/account-pendings', [
            'location_id' => $locationId,
            'position' => 'Coordinator',
            ...$details,
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['duplicate_details'])
            ->assertJsonPath(
                'errors.duplicate_details.0',
                'Your details already exist in the system. Please verify your information.',
            );

        $this->assertDatabaseCount('account_pendings', 0, 'account_pending_testing');
    }
}
