<?php

namespace Tests\Feature;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\Location;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AssetInventorySearchTest extends TestCase
{
    private const API = '/api/asset_inventory/inventory-search';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'inventory_search_testing',
            'database.connections.inventory_search_testing' => [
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
        (require database_path('migrations'.DIRECTORY_SEPARATOR.'2026_01_15_115932_create_locations_table.php'))->up();
        (require database_path('migrations'.DIRECTORY_SEPARATOR.'2026_02_05_070127_create_sites_table.php'))->up();
        foreach (glob(database_path('migrations'.DIRECTORY_SEPARATOR.'2026_11_10_*_create_asset_*_table.php')) as $path) {
            (require $path)->up();
        }
        foreach ([
            '2026_11_23_100000_create_asset_system_units_table.php',
            '2026_11_24_000000_add_import_fields_to_asset_system_units.php',
            '2026_12_22_190000_add_price_to_asset_system_units.php',
            '2026_11_21_000000_create_asset_item_requests_tables.php',
            '2026_11_21_000001_create_asset_liability_forms_table.php',
        ] as $migration) {
            (require database_path('migrations'.DIRECTORY_SEPARATOR.$migration))->up();
        }
        (require database_path('migrations'.DIRECTORY_SEPARATOR.'2026_12_04_000000_add_site_and_location_to_asset_tables.php'))->up();
    }

    public function test_combined_search_includes_all_six_categories_across_pages(): void
    {
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum');
        AssetDevice::create(['asset_tag' => 'D1', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available']);
        AssetMonitor::create(['asset_tag' => 'M1', 'brand' => 'AOC', 'status' => 'Available', 'availability' => 'Available']);
        AssetPeripheral::create(['asset_tag' => 'H1', 'peripheral_type' => 'Headset', 'status' => 'Active', 'quantity' => 3]);
        AssetPart::create(['asset_tag' => 'P1', 'name' => 'Adapter', 'part_type' => 'Adapter', 'status' => 'Working', 'quantity' => 2]);
        AssetOtherAsset::create(['asset_tag' => 'O1', 'name' => 'Chair', 'category' => 'Furniture', 'status' => 'Available']);
        $unit = AssetSystemUnit::create(['asset_tag' => 'S1', 'name' => 'Workstation', 'system_type' => 'Desktop', 'status' => 'Maintenance', 'station' => 'Desk Alpha', 'price' => 18000.25]);
        AssetSystemUnit::create(['asset_tag' => 'S2', 'name' => 'Deleted workstation', 'system_type' => 'Desktop', 'status' => 'Retired'])->delete();

        $categories = [];
        for ($page = 1; $page <= 3; $page++) {
            $response = $this->getJson(self::API.'?per_page=2&page='.$page)
                ->assertOk()->assertJsonPath('meta.total', 6)->assertJsonPath('meta.last_page', 3)
                ->assertJsonCount(2, 'data');
            $categories = array_merge($categories, array_column($response->json('data'), 'category'));
        }
        $this->assertEqualsCanonicalizing(['devices', 'system_units', 'monitors', 'peripherals', 'parts', 'other_assets'], $categories);

        $this->getJson(self::API.'?category=system_units&status=Maintenance')
            ->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', 'system_units:'.$unit->uuid)
            ->assertJsonPath('data.0.assetTag', 'S1')->assertJsonPath('data.0.deviceType', 'Desktop')
            ->assertJsonPath('data.0.name', 'Workstation')->assertJsonPath('data.0.price', 18000.25)
            ->assertJsonPath('data.0.availability', null)->assertJsonPath('data.0.quantity', null);
        $this->getJson(self::API.'?search=Desk%20Alpha')
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.category', 'system_units');
        $this->getJson('/api/asset_inventory/system_units/'.$unit->uuid)
            ->assertOk()->assertJsonPath('data.uuid', $unit->uuid)->assertJsonPath('data.id', 'S1');
    }

    public function test_combined_search_requires_admin_access_and_rejects_unknown_categories(): void
    {
        $this->getJson(self::API)->assertUnauthorized();
        $this->actingAs($this->user('employee', User::ROLE_EMPLOYEE), 'sanctum')
            ->getJson(self::API.'?category=system_units')->assertForbidden();
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum')
            ->getJson(self::API.'?category=unknown')->assertUnprocessable()->assertJsonValidationErrors('category');
    }

    public function test_combined_search_filters_by_location_and_includes_unassigned_assets(): void
    {
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum');
        $north = Location::create(['name' => 'North Office']);
        $south = Location::create(['name' => 'South Office']);
        AssetDevice::create([
            'asset_tag' => 'NORTH-DEVICE', 'device_type' => 'Laptop', 'brand' => 'Dell',
            'status' => 'Working', 'availability' => 'Available', 'location_id' => $north->id,
        ]);
        AssetMonitor::create([
            'asset_tag' => 'SOUTH-MONITOR', 'brand' => 'AOC', 'status' => 'Available',
            'availability' => 'Available', 'location_id' => $south->id,
        ]);
        AssetPart::create([
            'asset_tag' => 'UNASSIGNED-PART', 'name' => 'Adapter', 'part_type' => 'Adapter',
            'status' => 'Working', 'quantity' => 2,
        ]);

        $this->getJson(self::API.'?location='.$north->id)->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.assetTag', 'NORTH-DEVICE')
            ->assertJsonPath('data.0.locationId', $north->id)
            ->assertJsonPath('data.0.locationName', 'North Office');
        $this->getJson(self::API.'?location='.$south->id)->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.assetTag', 'SOUTH-MONITOR')
            ->assertJsonPath('data.0.locationName', 'South Office');
        $this->getJson(self::API.'?location=unassigned')->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.assetTag', 'UNASSIGNED-PART')
            ->assertJsonPath('data.0.locationId', null)
            ->assertJsonPath('data.0.locationName', null);
        $this->getJson(self::API.'?location=999999')->assertUnprocessable()
            ->assertJsonValidationErrors('location');
    }

    private function user(string $name, int $role): User
    {
        $user = new User(['name' => $name, 'email' => $name.'@example.test', 'role' => $role, 'password' => 'password']);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }
}
