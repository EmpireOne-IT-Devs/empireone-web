<?php

namespace Tests\Feature;

use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\Location;
use App\Models\Site;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class AssetSystemUnitTest extends TestCase
{
    private const API = '/api/asset_inventory/system_units';

    private const MIGRATION = 'migrations/2026_11_23_100000_create_asset_system_units_table.php';

    private const IMPORT_FIELDS_MIGRATION = 'migrations/2026_11_24_000000_add_import_fields_to_asset_system_units.php';

    private const OPTIONAL_TAGS_MIGRATION = 'migrations/2026_12_15_000001_make_asset_tags_nullable.php';

    private const IMPORT_API = '/api/asset_inventory/import';

    private Site $site;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'system_unit_testing',
            'database.connections.system_unit_testing' => [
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
        (require database_path(self::MIGRATION))->up();
        (require database_path(self::IMPORT_FIELDS_MIGRATION))->up();
        (require database_path('migrations/2026_01_15_115932_create_locations_table.php'))->up();
        (require database_path('migrations/2026_02_05_070127_create_sites_table.php'))->up();
        foreach (glob(database_path('migrations'.DIRECTORY_SEPARATOR.'2026_11_10_*_create_asset_*_table.php')) as $path) {
            (require $path)->up();
        }
        (require database_path('migrations/2026_12_04_000000_add_site_and_location_to_asset_tables.php'))->up();
        (require database_path('migrations/2026_11_21_000000_create_asset_item_requests_tables.php'))->up();
        (require database_path('migrations/2026_11_21_000001_create_asset_liability_forms_table.php'))->up();
        (require database_path(self::OPTIONAL_TAGS_MIGRATION))->up();
        (require database_path('migrations/2026_12_22_190000_add_price_to_asset_system_units.php'))->up();
        (require database_path('migrations/2026_12_22_201500_add_historical_inventory_fields.php'))->up();
        $location = Location::create(['name' => 'Main office']);
        $this->site = Site::create(['name' => 'Main site', 'location_id' => $location->id]);
    }

    public function test_inventory_import_sends_pc_rows_to_system_units_and_treats_none_as_empty(): void
    {
        $this->actingAs($this->user('admin'), 'sanctum');
        $sheetRow = fn (array $values) => [
            'unit' => 'PC', 'asset_tag' => 'None', 'sn' => 'None', 'model' => 'None', 'status' => 'Good',
            'condition' => 'Second Hand', 'nature' => 'None', 'date_purchased' => 'Undetermined', 'remarks' => 'JTV',
            ...$values,
        ];

        $analysis = $this->postJson(self::IMPORT_API.'/analyze', ['rows' => [
            $sheetRow(['asset_tag' => 'EOG001', 'sn' => 'SN-1', 'model' => 'HP', 'condition' => 'Brandnew', 'nature' => 'Dedicated', 'date_purchased' => '45292']),
            $sheetRow(['sn' => 'SN-2', 'status' => 'Damage', 'remarks' => 'Stock']),
            $sheetRow(['model' => 'TRENDSONIC', 'remarks' => 'Stock']),
            $sheetRow(['unit' => 'Monitor', 'model' => 'AOC']),
            $sheetRow(['unit' => 'Monitor', 'asset_tag' => 'MON001', 'model' => 'AOC']),
        ]])->assertOk()
            ->assertJsonPath('grouped.system_units', 3)
            ->assertJsonPath('rows.0.status', 'ready')
            ->assertJsonPath('rows.0.held', true)
            ->assertJsonPath('rows.0.payload.import_source.status', 'Good')
            ->assertJsonPath('rows.0.payload', fn ($payload) => array_diff_assoc([
                'asset_tag' => 'EOG001', 'serial_number' => 'SN-1', 'name' => 'HP', 'system_type' => 'Desktop',
                'status' => 'Available', 'condition' => 'Brandnew', 'nature' => 'Dedicated',
                'purchase_date' => '2024-01-01', 'account' => 'JTV',
            ], $payload) === [])
            ->assertJsonPath('rows.1.status', 'ready')
            ->assertJsonPath('rows.1.payload.asset_tag', '')
            ->assertJsonPath('rows.1.payload.serial_number', 'SN-2')
            ->assertJsonPath('rows.1.payload.name', 'PC')
            ->assertJsonPath('rows.1.payload.status', 'Maintenance')
            ->assertJsonPath('rows.2.status', 'ready')
            ->assertJsonPath('rows.2.warnings.0', fn ($warning) => str_contains($warning, 'UUID'))
            ->assertJsonPath('rows.3.module', 'monitors')
            ->assertJsonPath('rows.3.status', 'ready')
            ->assertJsonPath('rows.3.warnings.0', fn ($warning) => str_contains($warning, 'UUID'))
            ->assertJsonPath('rows.4.status', 'ready')
            ->assertJsonPath('rows.4.payload.serial_number', null)
            ->json('rows');

        $units = ['system_units' => ['rows' => array_column(array_slice($analysis, 0, 2), 'payload')]];
        $this->postJson(self::IMPORT_API.'/commit', ['modules' => $units, 'siteId' => $this->site->id])->assertOk()
            ->assertJsonPath('modules.system_units.imported', 2)
            ->assertJsonPath('modules.system_units.skipped', []);
        $this->assertSame(
            [null, 'EOG001'],
            AssetSystemUnit::orderBy('asset_tag')->pluck('asset_tag')->all(),
        );

        // A second import skips rows it can recognise by tag or serial number.
        $this->postJson(self::IMPORT_API.'/commit', ['modules' => $units, 'siteId' => $this->site->id])->assertOk()
            ->assertJsonPath('modules.system_units.skipped.0.reason', 'Duplicate asset tag');
        $this->assertSame(1, AssetSystemUnit::where('asset_tag', 'EOG001')->count());
        $this->assertSame(1, AssetSystemUnit::where('serial_number', 'SN-2')->count());

        $this->getJson(self::API.'?search=SN-1')->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', 'EOG001')
            ->assertJsonPath('data.0.serialNumber', 'SN-1')
            ->assertJsonPath('data.0.account', 'JTV')
            ->assertJsonPath('data.0.purchaseDate', '2024-01-01')
            ->assertJsonPath('data.0.condition', 'Brandnew')
            ->assertJsonPath('data.0.cpu', null);
    }

    public function test_system_units_without_tags_are_saved_without_generating_one(): void
    {
        $unit = $this->unit();
        $this->assertNull($unit->asset_tag);
    }

    public function test_only_admins_can_list_or_create_system_units(): void
    {
        $this->getJson(self::API)->assertUnauthorized();
        $this->postJson(self::API, $this->values())->assertUnauthorized();

        $this->actingAs($this->user('employee', User::ROLE_EMPLOYEE), 'sanctum');
        $this->getJson(self::API)->assertForbidden();
        $this->postJson(self::API, $this->values())->assertForbidden();
        $this->assertDatabaseCount('asset_system_units', 0);
    }

    public function test_price_is_optional_editable_and_limited_to_nonnegative_centavos(): void
    {
        $this->actingAs($this->user('admin'), 'sanctum');
        foreach ([-1, '1.234', '10000000000'] as $invalid) {
            $this->postJson(self::API, [...$this->values(), 'price' => $invalid])
                ->assertUnprocessable()->assertJsonValidationErrors('price');
        }

        $uuid = $this->postJson(self::API, [...$this->values(), 'price' => 24500.75])
            ->assertCreated()->assertJsonPath('data.price', 24500.75)->json('data.uuid');
        $url = self::API.'/'.$uuid;
        $this->getJson($url)->assertOk()->assertJsonPath('data.price', 24500.75);
        $this->putJson($url, [...$this->values(), 'price' => 0])->assertOk()->assertJsonPath('data.price', 0);
        $this->getJson(self::API)->assertOk()->assertJsonPath('data.0.price', 0);
        $this->putJson($url, [...$this->values(), 'price' => null])->assertOk()->assertJsonPath('data.price', null);
    }

    public function test_create_accepts_optional_asset_tags_and_preserves_a_supplied_tag(): void
    {
        $this->actingAs($this->user('admin'), 'sanctum');

        $this->postJson(self::API, [])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'type', 'cpu', 'ram', 'storage', 'os', 'status', 'location']);
        $this->postJson(self::API, [...$this->values(), 'name' => 'A', 'type' => 'Laptop', 'status' => 'Broken'])
            ->assertUnprocessable()->assertJsonValidationErrors(['name', 'type', 'status']);
        $this->assertDatabaseCount('asset_system_units', 0);

        $first = $this->postJson(self::API, [...$this->values(), 'id' => 'SU-9999', 'asset_tag' => 'SU-9999', 'uuid' => 'forged'])
            ->assertCreated()
            ->assertJsonPath('data.id', 'SU-9999')
            ->assertJsonPath('data.name', 'Dell OptiPlex 7010')
            ->assertJsonPath('data.type', 'Desktop')
            ->assertJsonPath('data.status', 'Available')
            ->assertJsonPath('data.station', null)
            ->assertJsonPath('data.customBuilt', false)
            ->json('data');
        $this->assertNotSame('forged', $first['uuid']);
        $this->assertDatabaseHas('asset_system_units', [
            'asset_tag' => 'SU-9999', 'system_type' => 'Desktop', 'cpu' => 'Intel Core i5-13500', 'location' => 'Main office',
        ]);

        $this->postJson(self::API, [...$this->values(), 'name' => 'Custom Build — Ryzen 7', 'station' => 'Station 04'])
            ->assertCreated()->assertJsonPath('data.id', null)
            ->assertJsonPath('data.station', 'Station 04')->assertJsonPath('data.customBuilt', true);

        $this->postJson(self::API, $this->values())->assertCreated()->assertJsonPath('data.id', null);
    }

    public function test_list_filters_paginates_and_reports_inventory_wide_stats(): void
    {
        $this->actingAs($this->user('admin'), 'sanctum');
        $this->getJson(self::API)->assertOk()->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.total', 0)->assertJsonPath('stats.total', 0);

        foreach (range(1, 11) as $number) {
            $this->unit([
                'name' => "Office Desktop {$number}", 'station' => "Station {$number}",
                ...($number === 1 ? ['asset_tag' => 'SU-SEARCH'] : []),
            ]);
        }
        $this->unit(['name' => 'Custom Build Creator', 'system_type' => 'Workstation', 'status' => 'Assigned', 'location' => 'Remote', 'cpu' => 'AMD Ryzen 7']);
        $this->unit(['name' => 'Rack Server', 'system_type' => 'Server', 'status' => 'Maintenance', 'os' => 'Windows Server 2022']);
        $this->unit(['name' => 'Removed Desktop'])->delete();

        $this->getJson(self::API)->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.total', 13)->assertJsonPath('meta.per_page', 10)->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('data.0.name', 'Rack Server')
            ->assertJsonPath('stats.total', 13)->assertJsonPath('stats.available', 11)
            ->assertJsonPath('stats.assigned', 1)->assertJsonPath('stats.custom', 1);
        $this->getJson(self::API.'?page=2')->assertOk()->assertJsonCount(3, 'data');

        $this->getJson(self::API.'?type=Workstation')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.name', 'Custom Build Creator')
            ->assertJsonPath('stats.total', 13);
        $this->getJson(self::API.'?status=Maintenance')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.type', 'Server');
        $this->getJson(self::API.'?location=Remote')->assertOk()->assertJsonPath('meta.total', 1);
        foreach (['ryzen' => 1, 'server 2022' => 1, 'Station 11' => 1, 'SU-SEARCH' => 1, 'removed' => 0] as $search => $total) {
            $this->getJson(self::API.'?search='.urlencode($search))->assertOk()->assertJsonPath('meta.total', $total);
        }
        $this->getJson(self::API.'?status=Available&type=Desktop&search=office')->assertOk()->assertJsonPath('meta.total', 11);

        $this->getJson(self::API.'?type=Laptop&status=Broken&per_page=101&page=0')->assertUnprocessable()
            ->assertJsonValidationErrors(['type', 'status', 'per_page', 'page']);
    }

    public function test_admins_can_view_update_and_delete_a_system_unit(): void
    {
        // Imported units have no specs or location; editing one must not require them.
        $unit = $this->unit(['cpu' => null, 'ram' => null, 'storage' => null, 'os' => null, 'location' => null, 'serial_number' => 'SN-7']);
        $url = self::API.'/'.$unit->uuid;
        $changes = [
            'name' => 'Front Desk PC', 'type' => 'Workstation', 'status' => 'Available',
            'station' => 'Station 02', 'serial_number' => 'SN-8', 'condition' => 'Second Hand',
            'nature' => 'Dedicated', 'purchase_date' => '2025-02-14', 'account' => 'IT Operations',
        ];

        $this->getJson($url)->assertUnauthorized();
        $this->actingAs($this->user('employee', User::ROLE_EMPLOYEE), 'sanctum');
        $this->getJson($url)->assertForbidden();
        $this->putJson($url, $changes)->assertForbidden();
        $this->deleteJson($url)->assertForbidden();
        $this->assertSame('Dell OptiPlex 7010', $unit->refresh()->name);

        $this->actingAs($this->user('admin'), 'sanctum');
        $this->getJson($url)->assertOk()->assertJsonPath('data.uuid', $unit->uuid)->assertJsonPath('data.serialNumber', 'SN-7');
        $this->getJson(self::API.'/'.Str::uuid())->assertNotFound();
        $this->putJson($url, [...$changes, 'type' => 'Laptop', 'name' => ''])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'type'])->assertJsonMissingValidationErrors(['cpu', 'location']);

        $this->putJson($url, [...$changes, 'asset_tag' => 'SU-9999', 'cpu' => 'Intel Core i7'])->assertOk()
            ->assertJsonPath('data.name', 'Front Desk PC')->assertJsonPath('data.type', 'Workstation')
            ->assertJsonPath('data.status', 'Available')->assertJsonPath('data.station', 'Station 02')
            ->assertJsonPath('data.cpu', 'Intel Core i7')
            ->assertJsonPath('data.id', 'SU-9999')->assertJsonPath('data.serialNumber', 'SN-8')
            ->assertJsonPath('data.condition', 'Second Hand')
            ->assertJsonPath('data.nature', 'Dedicated')
            ->assertJsonPath('data.purchaseDate', '2025-02-14')
            ->assertJsonPath('data.account', 'IT Operations')
            ->assertJsonPath('data.location', null);
        $this->putJson($url, [...$changes, 'asset_tag' => null])->assertOk()
            ->assertJsonPath('data.id', null);

        $this->deleteJson($url)->assertNoContent();
        $this->assertSoftDeleted('asset_system_units', ['uuid' => $unit->uuid]);
        $this->getJson($url)->assertNotFound();
        $this->getJson(self::API)->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_retry_and_rollback_preserve_pre_existing_prices_and_partial_inventory_fields(): void
    {
        $price = database_path('migrations/2026_12_22_190000_add_price_to_asset_system_units.php');
        $history = database_path('migrations/2026_12_22_201500_add_historical_inventory_fields.php');
        (require $history)->down();
        (require $price)->down();
        $this->assertFalse(Schema::hasColumn('asset_system_units', 'price'));

        Schema::table('asset_system_units', function (Blueprint $table) {
            $table->decimal('price', 12, 2)->nullable();
            $table->boolean('import_hold')->default(false);
        });
        $unit = $this->unit(['price' => 199.95]);
        $unit->forceFill(['import_hold' => true])->save();
        foreach ([$price, $history, $price, $history] as $migration) {
            (require $migration)->up();
        }
        $this->assertTrue(Schema::hasColumn('asset_system_units', 'import_source'));
        $this->assertTrue(Schema::hasColumn('asset_monitors', 'import_hold'));
        (require $history)->down();
        (require $price)->down();
        $this->assertFalse(Schema::hasColumn('asset_system_units', 'import_source'));
        $this->assertFalse(Schema::hasColumn('asset_monitors', 'import_hold'));
        $this->assertSame('199.95', $unit->refresh()->price);
        $this->assertTrue((bool) $unit->import_hold);
    }

    public function test_incompatible_history_column_stops_before_any_table_is_changed(): void
    {
        $history = database_path('migrations/2026_12_22_201500_add_historical_inventory_fields.php');
        (require $history)->down();
        Schema::table('asset_peripherals', fn (Blueprint $table) => $table->string('import_hold'));
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('asset_peripherals.import_hold');
        try {
            (require $history)->up();
        } finally {
            $this->assertFalse(Schema::hasColumn('asset_devices', 'import_hold'));
        }
    }

    public function test_migrations_are_reversible(): void
    {
        $imported = $this->unit(['cpu' => null, 'location' => null, 'serial_number' => 'SN-9']);

        (require database_path(self::OPTIONAL_TAGS_MIGRATION))->down();
        $this->assertNotNull($imported->refresh()->asset_tag);

        (require database_path(self::IMPORT_FIELDS_MIGRATION))->down();
        $this->assertFalse(Schema::hasColumn('asset_system_units', 'serial_number'));
        $this->assertFalse(Schema::hasColumn('asset_system_units', 'imported_at'));
        // Units imported without specs survive the rollback with an empty placeholder.
        $this->assertSame('', $imported->refresh()->cpu);

        (require database_path(self::MIGRATION))->down();
        $this->assertFalse(Schema::hasTable('asset_system_units'));
    }

    private function unit(array $overrides = []): AssetSystemUnit
    {
        return AssetSystemUnit::create([
            'name' => 'Dell OptiPlex 7010', 'system_type' => 'Desktop', 'cpu' => 'Intel Core i5-13500', 'ram' => '16 GB',
            'storage' => '512 GB SSD', 'os' => 'Windows 11 Pro', 'status' => 'Available', 'location' => 'Main office',
            ...$overrides,
        ]);
    }

    private function user(string $name, int $role = User::ROLE_ADMIN): User
    {
        $user = new User([
            'name' => ucfirst($name), 'email' => $name.'@example.test', 'role' => $role, 'password' => 'password',
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }

    private function values(): array
    {
        return [
            'name' => 'Dell OptiPlex 7010', 'type' => 'Desktop', 'cpu' => 'Intel Core i5-13500', 'ram' => '16 GB',
            'storage' => '512 GB SSD', 'os' => 'Windows 11 Pro', 'status' => 'Available', 'location' => 'Main office',
            'siteId' => $this->site->id,
        ];
    }
}
