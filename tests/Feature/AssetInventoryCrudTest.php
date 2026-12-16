<?php

namespace Tests\Feature;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AssetInventoryCrudTest extends TestCase
{
    private const API = '/api/asset_inventory/';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'asset_crud_testing',
            'database.connections.asset_crud_testing' => [
                'driver' => 'sqlite', 'database' => ':memory:', 'foreign_key_constraints' => true,
            ],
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
        foreach (glob(database_path('migrations'.DIRECTORY_SEPARATOR.'2026_11_10_*_create_asset_*_table.php')) as $path) {
            (require $path)->up();
        }
        (require database_path('migrations/2026_11_23_100000_create_asset_system_units_table.php'))->up();
        (require database_path('migrations/2026_11_21_000000_create_asset_item_requests_tables.php'))->up();
        (require database_path('migrations/2026_11_21_000001_create_asset_liability_forms_table.php'))->up();
        (require database_path('migrations/2026_12_15_000001_make_asset_tags_nullable.php'))->up();
    }

    public static function assets(): array
    {
        return [
            'device' => ['devices', 'devices', AssetDevice::class, ['device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available']],
            'monitor' => ['monitors', 'monitors', AssetMonitor::class, ['brand' => 'AOC', 'status' => 'Available', 'availability' => 'Available']],
            'part' => ['parts', 'parts', AssetPart::class, ['name' => 'Adapter', 'part_type' => 'Adapter', 'quantity' => 3, 'status' => 'Working']],
            'peripheral' => ['peripherals', 'peripherals', AssetPeripheral::class, ['peripheral_type' => 'Headset', 'quantity' => 3, 'status' => 'Active']],
            'other asset' => ['other_assets', 'other_assets', AssetOtherAsset::class, ['name' => 'Chair', 'category' => 'Furniture', 'status' => 'Available']],
        ];
    }

    #[DataProvider('assets')]
    public function test_only_admins_can_update_and_delete_an_asset(string $path, string $type, string $model, array $values): void
    {
        $asset = $model::create(['asset_tag' => 'TAG-001', 'notes' => 'Keep me.', ...$values]);
        $url = self::API.$path.'/'.$asset->uuid;
        $serialNumber = 'SERIAL-'.strtoupper(str_replace(' ', '-', $type));
        $payload = [
            'asset_tag' => 'TAG-002',
            'location' => 'Main office',
            ...$values,
            'serial_number' => $serialNumber,
            'condition' => 'Second Hand',
            'purchase_date' => '2025-12-01',
            'account' => 'Operations',
        ];
        if ($type !== 'peripherals') {
            $payload['nature'] = 'Shared';
        }

        $this->actingAs($this->user('employee', User::ROLE_EMPLOYEE), 'sanctum');
        $this->putJson($url, $payload)->assertForbidden();
        $this->deleteJson($url)->assertForbidden();

        $this->actingAs($this->user('admin'), 'sanctum');
        $model::create(['asset_tag' => 'TAKEN', ...$values]);
        $this->putJson($url, [...$payload, 'asset_tag' => 'TAKEN'])->assertUnprocessable()->assertJsonValidationErrors('asset_tag');
        $this->putJson($url, $payload)->assertOk()
            ->assertJsonPath('data.assetTag', 'TAG-002')->assertJsonPath('data.location', 'Main office')
            ->assertJsonPath('data.serialNumber', $serialNumber)
            ->assertJsonPath('data.condition', 'Second Hand')
            ->assertJsonPath('data.purchaseDate', '2025-12-01')
            ->assertJsonPath('data.account', 'Operations')
            // A partial update that omits notes keeps its existing value.
            ->assertJsonPath('data.notes', 'Keep me.');
        if ($type !== 'peripherals') {
            $this->assertSame('Shared', $model::findOrFail($asset->id)->nature);
        }
        $this->putJson($url, [...$payload, 'asset_tag' => null])->assertOk()
            ->assertJsonPath('data.assetTag', null);

        $this->deleteJson($url)->assertNoContent();
        $this->assertSoftDeleted($asset->getTable(), ['id' => $asset->id]);
        $this->getJson($url)->assertNotFound();
    }

    #[DataProvider('assets')]
    public function test_a_reserved_asset_cannot_be_deleted_or_edited_while_awaiting_acknowledgment(string $path, string $type, string $model, array $values): void
    {
        $this->actingAs($this->user('admin'), 'sanctum');
        $asset = $model::create(['asset_tag' => 'TAG-001', ...$values]);
        $url = self::API.$path.'/'.$asset->uuid;
        $payload = ['asset_tag' => 'TAG-001', 'location' => 'Main office', ...$values];
        // The same row id in another category must not be mistaken for this asset.
        $otherType = $type === 'parts' ? 'devices' : 'parts';
        $this->request($otherType, $asset, AssetItemRequest::APPROVED, AssetLiabilityForm::PENDING);
        $this->putJson($url, $payload)->assertOk();

        $request = $this->request($type, $asset, AssetItemRequest::PENDING);
        // Before final approval no liability form exists, so details can still be corrected.
        $this->putJson($url, [...$payload, 'location' => 'Remote'])->assertOk()->assertJsonPath('data.location', 'Remote');
        $this->deleteJson($url)->assertConflict()->assertJsonPath('message',
            "This asset is reserved by item request {$request->item_request_id}. It can be deleted after that request is rejected, voided or issued.");
        $this->assertNotSoftDeleted($asset->getTable(), ['id' => $asset->id]);

        $request->update(['status' => AssetItemRequest::APPROVED]);
        $form = $this->form($request, AssetLiabilityForm::PENDING);
        $this->putJson($url, [...$payload, 'location' => 'Changed'])->assertConflict()->assertJsonPath('message',
            "This asset is waiting for acknowledgment on item request {$request->item_request_id}. It can be edited after the liability form is acknowledged or voided.");
        $this->assertSame('Remote', $asset->refresh()->location);
        $this->deleteJson($url)->assertConflict();

        $form->update(['status' => AssetLiabilityForm::ACKNOWLEDGED]);
        $request->update(['status' => AssetItemRequest::ISSUED, 'reservation_active' => null]);
        $this->putJson($url, [...$payload, 'location' => 'Issued site'])->assertOk()->assertJsonPath('data.location', 'Issued site');
        $this->deleteJson($url)->assertNoContent();
        $this->assertSoftDeleted($asset->getTable(), ['id' => $asset->id]);
    }

    #[DataProvider('assets')]
    public function test_asset_tags_are_nullable_and_remain_unique_when_present(string $path, string $type, string $model, array $values): void
    {
        $first = $model::create(['asset_tag' => null, ...$values]);
        $second = $model::create(['asset_tag' => null, ...$values]);

        $this->assertNull($first->asset_tag);
        $this->assertNull($second->asset_tag);

        $model::create(['asset_tag' => 'TAG-UNIQUE', ...$values]);
        $this->expectException(\Illuminate\Database\QueryException::class);
        $model::create(['asset_tag' => 'TAG-UNIQUE', ...$values]);
    }

    public function test_asset_item_requests_and_liability_forms_allow_missing_asset_tags(): void
    {
        $asset = AssetPart::create([
            'asset_tag' => null, 'name' => 'Adapter', 'part_type' => 'Adapter',
            'quantity' => 1, 'status' => 'Working',
        ]);
        $request = $this->request('parts', $asset, AssetItemRequest::PENDING);
        $form = $this->form($request, AssetLiabilityForm::PENDING);

        $this->assertNull($request->asset_tag);
        $this->assertNull($form->asset_tag);
    }

    private function request(string $type, Model $asset, string $status, ?string $formStatus = null): AssetItemRequest
    {
        $user = $this->user('admin');
        $request = AssetItemRequest::create([
            'uuid' => (string) Str::uuid(),
            'item_request_id' => sprintf('ITM-REQ-202612-%04d', AssetItemRequest::count() + 1),
            'requester_id' => $user->id, 'assignee_id' => $user->id,
            'requester_name' => $user->name, 'requester_email' => $user->email,
            'assignee_name' => $user->name, 'assignee_email' => $user->email, 'employee_number' => 'EMP-100',
            'asset_type' => $type, 'asset_id' => $asset->id, 'asset_tag' => $asset->asset_tag, 'asset_name' => 'Asset',
            'request_type' => 'New Assignment', 'priority' => 'Normal', 'justification' => 'Needed.',
            'status' => $status, 'reservation_active' => true,
        ]);
        if ($formStatus !== null) {
            $this->form($request, $formStatus);
        }

        return $request;
    }

    private function form(AssetItemRequest $request, string $status): AssetLiabilityForm
    {
        return $request->liabilityForm()->create([
            'uuid' => (string) Str::uuid(), 'assignee_id' => $request->assignee_id,
            'employee_name' => $request->assignee_name, 'employee_number' => $request->employee_number,
            'asset_tag' => $request->asset_tag, 'source' => 'digital', 'status' => $status,
            'template_version' => AssetLiabilityForm::TEMPLATE_VERSION, 'document' => ['items' => []],
        ]);
    }

    private function user(string $name, int $role = User::ROLE_ADMIN): User
    {
        $email = $name.'@example.test';
        if ($existing = User::where('email', $email)->first()) {
            return $existing;
        }
        $user = new User(['name' => ucfirst($name), 'email' => $email, 'role' => $role, 'password' => 'password']);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }
}
