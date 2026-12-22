<?php

namespace Tests\Feature;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetReturn;
use App\Models\Location;
use App\Models\Site;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class AssetReturnInspectionTest extends TestCase
{
    private const API = '/api/asset_inventory/';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'asset_return_testing',
            'database.connections.asset_return_testing' => [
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
        (require database_path('migrations/2026_01_15_115932_create_locations_table.php'))->up();
        (require database_path('migrations/2026_02_05_070127_create_sites_table.php'))->up();
        foreach (glob(database_path('migrations'.DIRECTORY_SEPARATOR.'2026_11_10_*_create_asset_*_table.php')) as $path) {
            (require $path)->up();
        }
        foreach ([
            '2026_11_23_100000_create_asset_system_units_table.php',
            '2026_11_24_000000_add_import_fields_to_asset_system_units.php',
            '2026_11_21_000000_create_asset_item_requests_tables.php',
            '2026_11_21_000001_create_asset_liability_forms_table.php',
            '2026_12_10_000000_create_asset_liability_form_assets_table.php',
            '2026_12_11_000001_add_backfilled_to_asset_liability_form_assets.php',
            '2026_12_11_000002_create_asset_returns_table.php',
            '2026_12_04_000000_add_site_and_location_to_asset_tables.php',
            '2026_12_15_000001_make_asset_tags_nullable.php',
            '2026_12_22_201500_add_historical_inventory_fields.php',
        ] as $migration) {
            (require database_path('migrations'.DIRECTORY_SEPARATOR.$migration))->up();
        }
    }

    public function test_assigned_device_protects_lifecycle_site_location_and_account_but_accepts_unchanged_fields(): void
    {
        $admin = $this->user('admin');
        $this->actingAs($admin, 'sanctum');
        $north = $this->site('North', 'North Office');
        $south = $this->site('South', 'South Office');
        $asset = $this->device([
            'availability' => 'Assigned',
            'issued_to' => 'Legacy holder',
            'received_by' => 'Inventory admin',
            'account' => 'Operations',
            'site_id' => $north->id,
            'location_id' => $north->location_id,
            'location' => 'North Office',
        ]);
        $base = [
            'asset_tag' => 'DEVICE-1',
            'device_type' => 'Laptop',
            'brand' => 'Dell',
            'model' => 'Latitude',
            'status' => 'Working',
            'availability' => 'Assigned',
            'condition' => 'Brandnew',
            'price' => 1000,
            'account' => 'Operations',
            'issued_to' => 'Legacy holder',
            'received_by' => 'Inventory admin',
            'siteId' => $north->id,
            'location' => 'North Office',
            'notes' => 'Updated note',
        ];
        $url = self::API.'devices/'.$asset->uuid;

        $this->putJson($url, $base)->assertOk()
            ->assertJsonPath('data.lifecycleLock.canDelete', false)
            ->assertJsonPath('data.notes', 'Updated note');
        $this->putJson($url, [...$base, 'siteId' => $south->id])
            ->assertUnprocessable()->assertJsonValidationErrors('siteId');
        $this->putJson($url, [...$base, 'location' => 'South Office'])
            ->assertUnprocessable()->assertJsonValidationErrors('location');
        $this->putJson($url, [...$base, 'account' => 'Finance'])
            ->assertUnprocessable()->assertJsonValidationErrors('account');
        $this->putJson($url, [...$base, 'availability' => 'Available'])
            ->assertUnprocessable()->assertJsonValidationErrors('availability');

        $this->assertSame($north->id, $asset->refresh()->site_id);
        $this->assertSame($north->location_id, $asset->location_id);
        $this->assertSame('North Office', $asset->location);
        $this->assertSame('Operations', $asset->account);
        $this->assertSame('Assigned', $asset->availability);
    }

    public function test_legacy_assigned_system_unit_cannot_be_edited_or_deleted(): void
    {
        $this->actingAs($this->user('admin'), 'sanctum');
        $unit = \App\Models\AssetInventory\AssetSystemUnit::create([
            'name' => 'Legacy desktop', 'system_type' => 'Desktop', 'status' => 'Assigned',
            'location' => 'Main office', 'account' => 'Operations', 'station' => 'Desk 4',
        ]);
        $url = self::API.'system_units/'.$unit->uuid;

        $this->getJson($url)->assertOk()
            ->assertJsonPath('data.lifecycleLock.canEdit', false)
            ->assertJsonPath('data.lifecycleLock.canDelete', false);
        $this->putJson($url, [
            'name' => 'Changed desktop', 'type' => 'Desktop', 'status' => 'Assigned',
            'location' => 'Main office', 'account' => 'Operations', 'station' => 'Desk 4',
        ])->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->deleteJson($url)->assertConflict();

        $this->assertSame('Legacy desktop', $unit->refresh()->name);
        $this->assertSame('Assigned', $unit->status);
    }

    public function test_defective_assets_remain_visible_and_cannot_be_made_issuable_by_edit(): void
    {
        $this->actingAs($this->user('admin'), 'sanctum');
        $asset = $this->device([
            'status' => 'Defective',
            'availability' => 'Unavailable',
        ]);
        $payload = [
            'asset_tag' => 'DEVICE-1',
            'device_type' => 'Laptop',
            'brand' => 'Dell',
            'status' => 'Working',
            'availability' => 'Available',
            'condition' => 'Brandnew',
        ];

        $this->putJson(self::API.'devices/'.$asset->uuid, $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('status');
        $this->getJson(self::API.'devices')
            ->assertOk()->assertJsonPath('data.0.status', 'Defective');
        $this->assertSame('Defective', $asset->refresh()->status);
        $this->assertSame('Unavailable', $asset->availability);
    }

    public function test_damaged_return_cannot_restock_and_disposal_flag_keeps_asset_visible_owned_and_protected(): void
    {
        $admin = $this->user('admin');
        $this->actingAs($admin, 'sanctum');
        [$asset, $form] = $this->issuedDevice($admin);

        $return = $this->postJson(self::API.'device_returns', [
            'assetCategory' => 'devices',
            'assetUuid' => $asset->uuid,
            'liabilityFormUuid' => $form->uuid,
            'reason' => 'Replacement',
            'condition' => 'Damaged',
        ])->assertCreated()
            ->assertJsonPath('data.status', AssetReturn::PENDING_INSPECTION)
            ->json('data');
        $this->postJson(self::API.'device_returns', [
            'assetCategory' => 'devices',
            'assetUuid' => $asset->uuid,
            'liabilityFormUuid' => $form->uuid,
            'reason' => 'Replacement',
            'condition' => 'Damaged',
        ])->assertUnprocessable()->assertJsonValidationErrors('assetUuid');
        $this->getJson(self::API.'devices')
            ->assertOk()->assertJsonPath('data.0.lifecycleLock.canEdit', false);
        $this->deleteJson(self::API.'devices/'.$asset->uuid)->assertConflict();
        $this->putJson(self::API.'devices/'.$asset->uuid, [
            'asset_tag' => 'DEVICE-1', 'device_type' => 'Laptop', 'brand' => 'Dell',
            'status' => 'Working', 'availability' => 'Available', 'condition' => 'Brandnew',
        ])->assertConflict();

        $this->postJson(self::API.'device_returns/'.$return['uuid'].'/inspect', [
            'disposition' => 'restock',
        ])->assertUnprocessable()->assertJsonValidationErrors('disposition');
        $this->assertSame(AssetReturn::PENDING_INSPECTION, AssetReturn::where('uuid', $return['uuid'])->value('status'));
        $this->assertSame('Brandnew', $asset->refresh()->condition);
        $this->assertSame('Unavailable', $asset->availability);

        $this->postJson(self::API.'device_returns/'.$return['uuid'].'/inspect', [
            'disposition' => 'dispose',
            'inspectionNotes' => 'Requires formal review.',
        ])->assertOk()->assertJsonPath('data.status', AssetReturn::FOR_DISPOSAL);
        $this->postJson(self::API.'device_returns/'.$return['uuid'].'/inspect', [
            'disposition' => 'dispose',
        ])->assertConflict();

        $this->getJson(self::API.'devices')
            ->assertOk()->assertJsonPath('data.0.status', 'Working')
            ->assertJsonPath('data.0.availability', 'Unavailable');
        $this->deleteJson(self::API.'devices/'.$asset->uuid)->assertConflict();
        $this->putJson(self::API.'devices/'.$asset->uuid, [
            'asset_tag' => 'DEVICE-1', 'device_type' => 'Laptop', 'brand' => 'Dell',
            'status' => 'Working', 'availability' => 'Available', 'condition' => 'Brandnew',
        ])->assertUnprocessable()->assertJsonValidationErrors('availability');
        $this->assertSame('Brandnew', $asset->refresh()->condition);
        $this->assertSame('For Disposal', AssetReturn::where('uuid', $return['uuid'])->value('status'));
    }

    public function test_serviceable_return_can_complete_inspection_without_overwriting_purchase_condition(): void
    {
        $admin = $this->user('admin');
        $this->actingAs($admin, 'sanctum');
        [$asset, $form] = $this->issuedDevice($admin);

        $return = $this->postJson(self::API.'device_returns', [
            'assetCategory' => 'devices',
            'assetUuid' => $asset->uuid,
            'liabilityFormUuid' => $form->uuid,
            'reason' => 'Upgrade',
            'condition' => 'Good',
        ])->assertCreated()->json('data');
        $this->postJson(self::API.'device_returns/'.$return['uuid'].'/inspect', [
            'disposition' => 'restock',
        ])->assertOk()->assertJsonPath('data.status', AssetReturn::RESTOCKED);

        $asset->refresh();
        $this->assertSame('Brandnew', $asset->condition);
        $this->assertSame('Available', $asset->availability);
        $this->assertSame('Good', AssetReturn::where('uuid', $return['uuid'])->value('condition'));
    }

    public function test_return_lifecycle_checks_are_scoped_by_inventory_category_when_ids_match(): void
    {
        $admin = $this->user('admin');
        $this->actingAs($admin, 'sanctum');
        [$device, $form] = $this->issuedDevice($admin);
        $peripheral = AssetPeripheral::create([
            'asset_tag' => 'PERIPHERAL-1',
            'peripheral_type' => 'Headset',
            'quantity' => 2,
            'status' => 'Active',
        ]);
        $this->assertSame($device->id, $peripheral->id);

        $return = $this->postJson(self::API.'device_returns', [
            'assetCategory' => 'devices',
            'assetUuid' => $device->uuid,
            'liabilityFormUuid' => $form->uuid,
            'reason' => 'Upgrade',
            'condition' => 'Good',
        ])->assertCreated()->json('data');

        $this->getJson(self::API.'peripherals/'.$peripheral->uuid)
            ->assertOk()->assertJsonPath('data.lifecycleLock.canEdit', true);
        $this->assertSame(AssetReturn::PENDING_INSPECTION, AssetReturn::where('uuid', $return['uuid'])->value('status'));
    }

    private function issuedDevice(User $admin): array
    {
        $employee = $this->user('employee');
        $asset = $this->device([
            'availability' => 'Assigned',
            'issued_to' => 'Employee',
            'received_by' => $admin->name,
        ]);
        $form = AssetLiabilityForm::create([
            'uuid' => (string) Str::uuid(),
            'assignee_id' => $employee->id,
            'employee_name' => 'Employee',
            'employee_number' => 'EMP-1',
            'asset_tag' => $asset->asset_tag,
            'source' => 'digital',
            'status' => AssetLiabilityForm::ACKNOWLEDGED,
            'template_version' => AssetLiabilityForm::TEMPLATE_VERSION,
            'document' => ['items' => []],
        ]);
        AssetLiabilityFormAsset::create([
            'liability_form_id' => $form->id,
            'asset_category' => 'devices',
            'asset_id' => $asset->id,
            'asset_tag' => $asset->asset_tag,
            'issued_to_user_id' => $employee->id,
            'issued_by' => $admin->id,
        ]);

        return [$asset, $form];
    }

    private function device(array $overrides = []): AssetDevice
    {
        return AssetDevice::create([
            'asset_tag' => 'DEVICE-1',
            'device_type' => 'Laptop',
            'brand' => 'Dell',
            'status' => 'Working',
            'availability' => 'Available',
            'condition' => 'Brandnew',
            ...$overrides,
        ]);
    }

    private function site(string $name, string $locationName): Site
    {
        $location = Location::create(['name' => $locationName]);

        return Site::create(['name' => $name, 'location_id' => $location->id]);
    }

    private function user(string $name): User
    {
        $user = new User([
            'name' => ucfirst($name),
            'email' => $name.'@example.test',
            'role' => User::ROLE_ADMIN,
            'password' => 'password',
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }
}
