<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureAssetInventoryAccess;
use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetPurchaseRequest;
use App\Models\AssetInventory\AssetReturn;
use App\Models\AssetInventory\AssetSavedReport;
use App\Models\ER\ERLeader;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class AssetInventoryAccessTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config([
            'database.default' => 'asset_access_testing',
            'database.connections.asset_access_testing' => ['driver' => 'sqlite', 'database' => ':memory:'],
            'asset_inventory.full_departments' => [1, 2],
            'asset_inventory.liability_departments' => [1],
            'item_request.steps.department_head.email' => 'approver@example.com',
        ]);
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->unsignedTinyInteger('role');
            $table->timestamps();
        });
        Schema::create('account_employees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable();
            $table->foreignId('department_id')->nullable();
            $table->timestamps();
        });
        Schema::create('e_r_leaders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->foreignId('location_id')->nullable();
            $table->timestamps();
        });
    }

    private function user(int $role, ?int $department, ?string $email = null): User
    {
        $user = User::forceCreate([
            'name' => 'User', 'email' => $email ?? uniqid().'@example.com', 'password' => 'secret',
            'role' => $role, 'email_verified_at' => now(),
        ]);
        if ($department !== null) {
            $user->account_employee()->create(['department_id' => $department]);
        }

        return $user;
    }

    private function allows(User $user, string $ability, string $model): bool
    {
        return Gate::forUser($user)->allows($ability, $model);
    }

    public function test_it_department_gets_everything_including_liability_forms(): void
    {
        $it = $this->user(User::ROLE_ADMIN, 1);

        foreach ([AssetDevice::class, AssetReturn::class, AssetSavedReport::class, AssetItemRequest::class, AssetPurchaseRequest::class, AssetLiabilityForm::class] as $model) {
            $this->assertTrue($this->allows($it, 'viewAny', $model), $model);
        }
        $this->assertTrue($this->allows($it, 'recordPaper', AssetLiabilityForm::class));
    }

    public function test_employee_role_in_it_department_gets_full_access_in_employee_area(): void
    {
        $employee = $this->user(User::ROLE_EMPLOYEE, 1);

        $this->assertTrue($employee->hasAssetInventoryAccess());
        $this->assertTrue($employee->canManageLiabilityForms());
        $this->assertSame('employee', $employee->assetArea());
        foreach ([AssetDevice::class, AssetReturn::class, AssetSavedReport::class, AssetItemRequest::class, AssetPurchaseRequest::class, AssetLiabilityForm::class] as $model) {
            $this->assertTrue($this->allows($employee, 'viewAny', $model), $model);
        }
    }

    public function test_department_two_gets_everything_except_liability_forms(): void
    {
        $admin = $this->user(User::ROLE_ADMIN, 2);

        foreach ([AssetDevice::class, AssetReturn::class, AssetSavedReport::class, AssetItemRequest::class, AssetPurchaseRequest::class] as $model) {
            $this->assertTrue($this->allows($admin, 'viewAny', $model), $model);
        }
        $this->assertFalse($this->allows($admin, 'viewAny', AssetLiabilityForm::class));
        $this->assertFalse($this->allows($admin, 'recordPaper', AssetLiabilityForm::class));

        $middleware = new EnsureAssetInventoryAccess;
        $request = Request::create('/');
        $request->setUserResolver(fn () => $admin);
        $this->assertSame(204, $middleware->handle($request, fn () => response()->noContent())->getStatusCode());
        $this->expectException(HttpException::class);
        $middleware->handle($request, fn () => response()->noContent(), 'liability');
    }

    public function test_other_departments_and_missing_profiles_are_denied(): void
    {
        foreach ([
            $this->user(User::ROLE_ADMIN, 3),
            $this->user(User::ROLE_ADMIN, null),
            $this->user(User::ROLE_EMPLOYEE, 3),
            $this->user(User::ROLE_APPLICANT, 1),
        ] as $user) {
            $this->assertFalse($user->hasAssetInventoryAccess());
            $this->assertFalse($this->allows($user, 'viewAny', AssetDevice::class));
            $this->assertFalse($this->allows($user, 'create', AssetItemRequest::class));
            $this->assertFalse($this->allows($user, 'viewAny', AssetLiabilityForm::class));
        }
    }

    public function test_approver_outside_granted_departments_can_still_decide(): void
    {
        $approver = $this->user(User::ROLE_ADMIN, 3, 'approver@example.com');

        $this->assertFalse($this->allows($approver, 'viewAny', AssetItemRequest::class));
        $this->assertTrue(Gate::forUser($approver)->allows('decide', [AssetItemRequest::class, 'department_head']));
    }

    public function test_leader_only_gets_own_purchase_and_item_requests(): void
    {
        $leader = $this->user(User::ROLE_EMPLOYEE, 3);
        ERLeader::create(['user_id' => $leader->id]);
        $other = $this->user(User::ROLE_EMPLOYEE, 3);

        $this->assertTrue($leader->canUseAssetRequests());
        $this->assertFalse($other->canUseAssetRequests());
        foreach ([AssetItemRequest::class, AssetPurchaseRequest::class] as $model) {
            $this->assertTrue($this->allows($leader, 'viewAny', $model), $model);
            $this->assertTrue($this->allows($leader, 'create', $model), $model);
            $this->assertFalse($this->allows($other, 'create', $model), $model);
            $this->assertTrue(Gate::forUser($leader)->allows('view', (new $model)->forceFill(['requester_id' => $leader->id])), $model);
            $this->assertFalse(Gate::forUser($leader)->allows('view', (new $model)->forceFill(['requester_id' => $other->id])), $model);
        }
        foreach ([AssetDevice::class, AssetReturn::class, AssetSavedReport::class, AssetLiabilityForm::class] as $model) {
            $this->assertFalse($this->allows($leader, 'viewAny', $model), $model);
        }

        $middleware = new EnsureAssetInventoryAccess;
        $request = Request::create('/');
        $request->setUserResolver(fn () => $leader);
        $this->assertSame(204, $middleware->handle($request, fn () => response()->noContent(), 'requests')->getStatusCode());
        $this->expectException(HttpException::class);
        $middleware->handle($request, fn () => response()->noContent());
    }
}
