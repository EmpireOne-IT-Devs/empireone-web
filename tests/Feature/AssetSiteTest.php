<?php

namespace Tests\Feature;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\Location;
use App\Models\Site;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AssetSiteTest extends TestCase
{
    private const API = '/api/asset_inventory/';

    private const MIGRATION = 'migrations/2026_12_04_000000_add_site_and_location_to_asset_tables.php';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'asset_site_testing',
            'database.connections.asset_site_testing' => [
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
        (require database_path('migrations/2026_11_23_100000_create_asset_system_units_table.php'))->up();
        (require database_path('migrations/2026_11_24_000000_add_import_fields_to_asset_system_units.php'))->up();
        (require database_path('migrations/2026_11_21_000000_create_asset_item_requests_tables.php'))->up();
        (require database_path('migrations/2026_11_21_000001_create_asset_liability_forms_table.php'))->up();
        (require database_path(self::MIGRATION))->up();
        (require database_path('migrations/2026_12_15_000001_make_asset_tags_nullable.php'))->up();
        (require database_path('migrations/2026_12_22_201500_add_historical_inventory_fields.php'))->up();
    }

    public function test_site_lookup_preserves_existing_fields_and_adds_linked_location_names(): void
    {
        $this->actingAs($this->user(), 'sanctum');
        $north = $this->site('Site 1', 'North Office');
        $south = $this->site('Site 1', 'South Office');
        $unlinked = Site::create(['name' => 'Site 1', 'status' => 'Active']);

        $response = $this->getJson('/api/sites')->assertOk()
            ->assertJsonPath('message', 'Sites retrieved successfully!')->assertJsonCount(3, 'data');
        $rows = collect($response->json('data'))->keyBy('id');

        foreach ([[$north, 'North Office'], [$south, 'South Office'], [$unlinked, null]] as [$site, $location]) {
            $this->assertEquals([
                ...$site->refresh()->attributesToArray(),
                'locationName' => $location,
            ], $rows->get($site->id));
        }
    }

    public static function assets(): array
    {
        return [
            'device' => ['devices', AssetDevice::class, ['device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available']],
            'system unit' => ['system_units', AssetSystemUnit::class, ['name' => 'Desktop PC', 'type' => 'Desktop', 'cpu' => 'i5', 'ram' => '16GB', 'storage' => '512GB', 'os' => 'Windows', 'status' => 'Available', 'station' => 'Desk A']],
            'monitor' => ['monitors', AssetMonitor::class, ['brand' => 'AOC', 'status' => 'Available', 'availability' => 'Available']],
            'peripheral' => ['peripherals', AssetPeripheral::class, ['peripheral_type' => 'Headset', 'quantity' => 3, 'status' => 'Active']],
            'part' => ['parts', AssetPart::class, ['name' => 'Adapter', 'part_type' => 'Adapter', 'quantity' => 3, 'status' => 'Working']],
            'other asset' => ['other_assets', AssetOtherAsset::class, ['name' => 'Chair', 'category' => 'Furniture', 'status' => 'Available']],
        ];
    }

    #[DataProvider('assets')]
    public function test_create_and_update_derive_location_from_site_and_preserve_legacy_forms(string $path, string $model, array $values): void
    {
        $this->actingAs($this->user(), 'sanctum');
        $north = $this->site('North Office', 'North');
        $south = $this->site('South Office', 'South');
        $legacy = [...$values, 'asset_tag' => 'LEGACY', 'location' => 'Old location', 'site' => 'Desk A'];

        $this->postJson(self::API.$path, $legacy)->assertUnprocessable()->assertJsonValidationErrors('siteId');
        $oldAttributes = $legacy;
        if ($path === 'system_units') {
            unset($oldAttributes['type']);
            $oldAttributes['system_type'] = 'Desktop';
        }
        $oldAsset = $model::create($oldAttributes);
        $legacyUpdate = [...$values, 'asset_tag' => $oldAsset->asset_tag];
        $this->putJson(self::API.$path.'/'.$oldAsset->uuid, $legacyUpdate)->assertOk()
            ->assertJsonPath('data.siteId', null)->assertJsonPath('data.location', 'Old location');

        $selected = [...$legacy, 'asset_tag' => 'SELECTED', 'siteId' => $north->id, 'locationId' => $south->location_id];
        if ($path === 'system_units') {
            unset($selected['location']);
        }
        $this->postJson(self::API.$path, $selected)->assertCreated()
            ->assertJsonPath('data.siteId', $north->id)->assertJsonPath('data.siteName', 'North Office')
            ->assertJsonPath('data.locationId', $north->location_id)->assertJsonPath('data.locationName', 'North')
            ->assertJsonPath('data.location', 'North');

        $asset = $model::latest('id')->firstOrFail();
        $url = self::API.$path.'/'.$asset->uuid;
        $update = [...$values, 'asset_tag' => $asset->asset_tag, 'location' => 'Untrusted location', 'site' => 'Desk A'];
        $this->putJson($url, [...$update, 'siteId' => $south->id])->assertOk()
            ->assertJsonPath('data.siteId', $south->id)->assertJsonPath('data.location', 'South');
        $this->putJson($url, $update)->assertOk()
            ->assertJsonPath('data.siteId', $south->id)->assertJsonPath('data.location', 'South');
        $this->postJson(self::API.$path, [...$legacy, 'asset_tag' => 'INVALID', 'siteId' => 99999])
            ->assertUnprocessable()->assertJsonValidationErrors('siteId');

        if ($path === 'system_units') {
            $this->assertSame('Desk A', $asset->refresh()->station);
        } else {
            $this->assertSame('Desk A', $asset->refresh()->site);
        }
    }

    public function test_batch_site_overrides_row_locations_for_all_modules_and_invalid_sites_write_nothing(): void
    {
        $this->actingAs($this->user(), 'sanctum');
        $site = $this->site('Import Office', 'Import Location');
        $modules = [];
        foreach (self::assets() as [$path, $model, $values]) {
            if ($path === 'system_units') {
                unset($values['type']);
                $values['system_type'] = 'Desktop';
            }
            $modules[$path] = ['rows' => [[
                ...$values, 'asset_tag' => 'IMPORT-'.$path, 'location' => 'Spreadsheet location',
                ...(isset($values['quantity']) ? ['quantity' => 1] : []),
                'account' => 'Stock',
                'site_id' => 99999, 'location_id' => 99999, 'siteId' => 99999,
            ]]];
        }

        $this->postJson(self::API.'import/commit', ['modules' => $modules, 'siteId' => 99999])
            ->assertUnprocessable()->assertJsonValidationErrors('siteId');
        foreach (self::assets() as [$path, $model]) {
            $this->assertSame(0, $model::count());
        }

        $response = $this->postJson(self::API.'import/commit', ['modules' => $modules, 'siteId' => $site->id])->assertOk();
        foreach (self::assets() as [$path, $model]) {
            $response->assertJsonPath("modules.{$path}.imported", 1);
            $asset = $model::sole();
            $this->assertEquals($site->id, $asset->site_id);
            $this->assertEquals($site->location_id, $asset->location_id);
            $this->assertSame('Import Location', $asset->location);
        }

        $this->postJson(self::API.'import/commit', ['modules' => $modules, 'siteId' => $site->id])
            ->assertOk()->assertJsonPath('modules.devices.imported', 0)
            ->assertJsonPath('modules.devices.skipped.0.reason', 'Duplicate asset tag');
    }

    public function test_imports_require_a_batch_site_even_when_rows_contain_site_ids(): void
    {
        $this->actingAs($this->user(), 'sanctum');
        $row = [
            'asset_tag' => 'NO-SITE', 'device_type' => 'Laptop', 'brand' => 'Dell',
            'status' => 'Working', 'availability' => 'Available', 'location' => 'Legacy location',
            'site_id' => 99999, 'location_id' => 99999, 'siteId' => 99999,
        ];
        $this->postJson(self::API.'import/commit', ['modules' => ['devices' => ['rows' => [$row]]]])
            ->assertUnprocessable()->assertJsonValidationErrors('siteId');
        $this->postJson(self::API.'devices/import', ['rows' => [$row]])
            ->assertUnprocessable()->assertJsonValidationErrors('siteId');
        $this->assertSame(0, AssetDevice::count());
    }

    public function test_legacy_device_import_uses_the_batch_site_and_keeps_station_text(): void
    {
        $this->actingAs($this->user(), 'sanctum');
        $site = $this->site('Legacy Import Office', 'Legacy Import Location');
        $row = [
            'asset_tag' => 'OLD-IMPORT', 'device_type' => 'Laptop', 'brand' => 'Dell', 'account' => 'Stock',
            'status' => 'Working', 'availability' => 'Available', 'location' => 'Wrong location', 'site' => 'Desk A',
        ];
        $this->postJson(self::API.'devices/import', ['rows' => [$row], 'siteId' => 99999])
            ->assertUnprocessable()->assertJsonValidationErrors('siteId');
        $this->assertSame(0, AssetDevice::count());
        $this->postJson(self::API.'devices/import', ['rows' => [$row], 'siteId' => $site->id])
            ->assertOk()->assertJsonPath('imported', 1);
        $asset = AssetDevice::sole();
        $this->assertEquals($site->id, $asset->site_id);
        $this->assertEquals($site->location_id, $asset->location_id);
        $this->assertSame('Legacy Import Location', $asset->location);
        $this->assertSame('Desk A', $asset->site);

        $this->postJson(self::API.'devices/import', [
            'rows' => [
                $row,
                [...$row, 'asset_tag' => 'OLD-IMPORT-SECOND'],
                [...$row, 'asset_tag' => '', 'serial_number' => ''],
            ],
            'siteId' => $site->id,
        ])->assertOk()
            ->assertJsonPath('imported', 2)
            ->assertJsonPath('rows.0.sourceRow', 2)
            ->assertJsonPath('rows.0.category', 'devices')
            ->assertJsonPath('rows.0.result', 'skipped')
            ->assertJsonPath('rows.1.result', 'imported')
            ->assertJsonPath('rows.2.sourceRow', 4)
            ->assertJsonPath('rows.2.result', 'imported');
        $this->assertSame(3, AssetDevice::count());
    }

    public function test_device_import_saves_tagless_rows_with_or_without_a_serial(): void
    {
        $this->actingAs($this->user(), 'sanctum');
        $site = $this->site('Import Office', 'Import Location');
        $row = [
            'asset_tag' => '', 'serial_number' => 'DEVICE-SN-1', 'device_type' => 'Laptop',
            'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available', 'account' => 'Stock',
        ];

        $this->postJson(self::API.'devices/import', ['rows' => [$row], 'siteId' => $site->id])
            ->assertOk()->assertJsonPath('imported', 1);
        $this->assertDatabaseHas('asset_devices', [
            'asset_tag' => null, 'serial_number' => 'DEVICE-SN-1',
        ]);

        $this->postJson(self::API.'devices/import', [
            'rows' => [[...$row, 'serial_number' => '']], 'siteId' => $site->id,
        ])->assertOk()
            ->assertJsonPath('imported', 1)
            ->assertJsonPath('rows.0.sourceRow', 2)
            ->assertJsonPath('rows.0.category', 'devices')
            ->assertJsonPath('rows.0.result', 'imported');
        $this->assertSame(2, AssetDevice::distinct()->count('uuid'));
    }

    public function test_a_site_without_a_parent_location_does_not_invent_a_location(): void
    {
        $this->actingAs($this->user(), 'sanctum');
        $site = Site::create(['name' => 'Unlinked Office', 'status' => 'Active']);
        $this->postJson(self::API.'devices', [
            'asset_tag' => 'UNLINKED', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working',
            'availability' => 'Available', 'siteId' => $site->id, 'location' => 'Untrusted location',
        ])->assertCreated()
            ->assertJsonPath('data.siteId', $site->id)->assertJsonPath('data.siteName', 'Unlinked Office')
            ->assertJsonPath('data.locationId', null)->assertJsonPath('data.locationName', null)
            ->assertJsonPath('data.location', null);
    }

    public function test_migration_backfills_only_unambiguous_names_and_rollback_preserves_legacy_text(): void
    {
        $migration = require database_path(self::MIGRATION);
        $migration->down();
        $site = $this->site('Office', 'North');
        $this->site('Office', 'South');
        $this->site('Duplicate', 'North');
        Site::create(['name' => 'Duplicate', 'location_id' => $site->location_id]);

        foreach (self::assets() as [$path, $model, $values]) {
            if ($path === 'system_units') {
                unset($values['type']);
                $values['system_type'] = 'Desktop';
            }
            $model::create([...$values, 'asset_tag' => 'MATCH', 'location' => ' north ', 'site' => ' OFFICE ', 'station' => 'Office']);
            $model::create([...$values, 'asset_tag' => 'AMBIGUOUS', 'location' => null, 'site' => 'Office']);
            $model::create([...$values, 'asset_tag' => 'DUPLICATE', 'location' => 'North', 'site' => 'Duplicate']);
            $model::create([...$values, 'asset_tag' => 'UNKNOWN', 'location' => 'Unknown location', 'site' => 'Office']);
        }

        $migration->up();
        foreach (self::assets() as [$path, $model]) {
            $matched = $model::where('asset_tag', 'MATCH')->firstOrFail();
            $this->assertEquals($site->location_id, $matched->location_id);
            if (in_array($path, ['system_units', 'monitors'], true)) {
                $this->assertNull($matched->site_id);
            } else {
                $this->assertEquals($site->id, $matched->site_id);
            }
            $this->assertNull($model::where('asset_tag', 'AMBIGUOUS')->firstOrFail()->site_id);
            $this->assertNull($model::where('asset_tag', 'DUPLICATE')->firstOrFail()->site_id);
            $unknown = $model::where('asset_tag', 'UNKNOWN')->firstOrFail();
            $this->assertNull($unknown->site_id);
            $this->assertNull($unknown->location_id);
        }

        $migration->down();
        foreach (self::assets() as [$path, $model]) {
            $this->assertFalse(Schema::hasColumn((new $model)->getTable(), 'site_id'));
            $this->assertFalse(Schema::hasColumn((new $model)->getTable(), 'location_id'));
            $this->assertSame(' north ', $model::where('asset_tag', 'MATCH')->firstOrFail()->location);
            $this->assertSame(4, $model::count());
        }
    }

    public function test_deleted_site_and_location_do_not_delete_assets_or_legacy_text(): void
    {
        $this->actingAs($this->user(), 'sanctum');
        $site = $this->site('Office', 'North');
        $this->postJson(self::API.'devices', [
            'asset_tag' => 'KEEP', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working',
            'availability' => 'Available', 'siteId' => $site->id,
        ])->assertCreated();
        $locationId = $site->location_id;
        $site->delete();
        $this->assertNull(AssetDevice::sole()->site_id);
        Location::findOrFail($locationId)->delete();
        $asset = AssetDevice::sole();
        $this->assertNull($asset->location_id);
        $this->assertSame('North', $asset->location);
    }

    private function site(string $name, string $locationName): Site
    {
        $location = Location::firstOrCreate(['name' => $locationName]);

        return Site::create(['name' => $name, 'location_id' => $location->id, 'status' => 'Active']);
    }

    private function user(): User
    {
        $user = new User([
            'name' => 'Inventory admin', 'email' => 'inventory-admin@example.test',
            'role' => User::ROLE_ADMIN, 'password' => 'password',
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }
}
