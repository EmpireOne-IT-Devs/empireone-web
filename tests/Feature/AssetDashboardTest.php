<?php

namespace Tests\Feature;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetPurchaseRequest;
use App\Models\AssetInventory\AssetReturn;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\Location;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class AssetDashboardTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config([
            'database.default' => 'asset_dashboard_testing',
            'database.connections.asset_dashboard_testing' => [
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
            '2026_12_22_201500_add_historical_inventory_fields.php',
            '2026_11_21_000000_create_asset_item_requests_tables.php',
            '2026_11_21_000001_create_asset_liability_forms_table.php',
            '2026_11_18_230000_create_asset_purchase_requests_tables.php',
            '2026_12_10_000000_create_asset_liability_form_assets_table.php',
            '2026_12_11_000001_add_backfilled_to_asset_liability_form_assets.php',
            '2026_12_11_000002_create_asset_returns_table.php',
        ] as $migration) {
            (require database_path('migrations'.DIRECTORY_SEPARATOR.$migration))->up();
        }
        (require database_path('migrations'.DIRECTORY_SEPARATOR.'2026_12_04_000000_add_site_and_location_to_asset_tables.php'))->up();
    }

    public function test_dashboard_requires_an_administrator(): void
    {
        $this->getJson('/api/asset_inventory/dashboard')->assertUnauthorized();
        $this->actingAs($this->user('employee', User::ROLE_EMPLOYEE), 'sanctum')
            ->getJson('/api/asset_inventory/dashboard')->assertForbidden();
        $this->getJson('/api/asset_inventory/dashboard?location=999999')->assertForbidden();
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum')
            ->getJson('/api/asset_inventory/dashboard')->assertOk()
            ->assertJsonPath('data.value', 0)
            ->assertJsonPath('data.stations', 0)
            ->assertJsonPath('data.alerts', [])
            ->assertJsonPath('data.activity', []);
        $this->getJson('/api/asset_inventory/dashboard?location=999999')
            ->assertUnprocessable()->assertJsonValidationErrors('location');
    }

    public function test_missing_return_ledger_does_not_report_unverified_ownership_totals(): void
    {
        Schema::rename('asset_returns', 'unavailable_returns');

        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum')
            ->getJson('/api/asset_inventory/dashboard')->assertStatus(409)
            ->assertJsonMissingPath('data.ownedUnits');
    }

    public function test_current_values_stock_alerts_and_distinct_stations_update_without_deleted_assets(): void
    {
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum');
        $north = Location::create(['name' => 'North Office']);
        $south = Location::create(['name' => 'South Office']);
        AssetDevice::create(['asset_tag' => 'D1', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Assigned', 'price' => 100, 'location_id' => $north->id]);
        AssetMonitor::create(['asset_tag' => 'M1', 'brand' => 'AOC', 'status' => 'For Repair', 'availability' => 'Available', 'price' => 50, 'location_id' => $north->id]);
        AssetMonitor::create(['asset_tag' => 'M2', 'brand' => 'AOC', 'status' => 'Available', 'availability' => 'Available'])->delete();
        $part = AssetPart::create(['asset_tag' => 'P1', 'name' => 'Adapter', 'part_type' => 'Adapter', 'status' => 'Working', 'quantity' => 2, 'low_stock_threshold' => 2, 'price' => 10, 'location_id' => $north->id]);
        AssetPeripheral::create(['asset_tag' => 'H1', 'peripheral_type' => 'Headset', 'status' => 'Active', 'quantity' => 3, 'low_stock_threshold' => 3, 'location_id' => $south->id]);
        AssetOtherAsset::create(['asset_tag' => 'O1', 'name' => 'Chair', 'category' => 'Furniture', 'status' => 'Available', 'assigned_to' => 'Employee', 'price' => 25, 'location_id' => $north->id]);
        AssetOtherAsset::create(['asset_tag' => 'O2', 'name' => 'Chair', 'category' => 'Furniture', 'status' => 'Available', 'assigned_to' => 'Available', 'price' => 40, 'location_id' => $south->id]);
        foreach ([['Desk A', $north->id], [' desk a ', $south->id], ['', null]] as $index => [$station, $locationId]) {
            AssetSystemUnit::create(['asset_tag' => 'S'.$index, 'name' => 'PC', 'system_type' => 'Desktop', 'status' => 'Assigned', 'station' => $station, 'location_id' => $locationId]);
        }

        $response = $this->getJson('/api/asset_inventory/dashboard')->assertOk()
            ->assertJsonPath('data.value', 235)
            ->assertJsonPath('data.stockValue', 20)
            ->assertJsonPath('data.assignedValue', 125)
            ->assertJsonPath('data.attentionValue', 50)
            ->assertJsonPath('data.missingPrices', 6)
            ->assertJsonPath('data.stations', 1)
            ->assertJsonPath('data.categories.0.count', 1)
            ->assertJsonPath('data.categories.1.assigned', 3)
            ->assertJsonPath('data.categories.2.count', 3)
            ->assertJsonPath('data.categories.1.value', null)
            ->assertJsonPath('data.categories.5.assigned', 1)
            ->assertJsonPath('data.unassignedValue', 40)
            ->assertJsonPath('data.issuedStockValue', 0)
            ->assertJsonPath('data.ownedUnits', 12)
            ->assertJsonPath('data.pricedUnits', 6)
            ->assertJsonPath('data.legacyAssigned', 3)
            ->assertJsonPath('data.categories.1.legacyAssigned', 3)
            ->assertJsonPath('data.categories.2.value', null)
            ->assertJsonPath('data.categories.2.missingPrices', 3);
        $this->assertClassValuesSumToTotal($response->json('data'));
        $this->assertContains('Parts & Accessories: low or zero stock', array_column($response->json('data.alerts'), 'label'));
        $this->assertContains('Peripherals: low or zero stock', array_column($response->json('data.alerts'), 'label'));
        $this->assertContains('Monitors: needs attention', array_column($response->json('data.alerts'), 'label'));
        $this->assertNotContains('M2', array_column($response->json('data.activity'), 'asset'));

        $northResponse = $this->getJson('/api/asset_inventory/dashboard?location='.$north->id)->assertOk()
            ->assertJsonPath('data.value', 195)
            ->assertJsonPath('data.stockValue', 20)
            ->assertJsonPath('data.stations', 1)
            ->assertJsonPath('data.categories.1.count', 1)
            ->assertJsonPath('data.categories.2.count', 0)
            ->assertJsonPath('data.missingPrices', 1)
            ->assertJsonPath('data.legacyAssigned', 1);
        $northActivity = array_column($northResponse->json('data.activity'), 'asset');
        $this->assertNotContains('H1', $northActivity);
        $this->assertNotContains('O2', $northActivity);
        $this->assertNotContains('S1', $northActivity);
        $northAlerts = array_column($northResponse->json('data.alerts'), 'label');
        $this->assertContains('Parts & Accessories: low or zero stock', $northAlerts);
        $this->assertNotContains('Peripherals: low or zero stock', $northAlerts);

        $unassignedResponse = $this->getJson('/api/asset_inventory/dashboard?location=unassigned')->assertOk()
            ->assertJsonPath('data.value', 0)
            ->assertJsonPath('data.categories.1.count', 1)
            ->assertJsonPath('data.stations', 0);
        $this->assertContains('S2', array_column($unassignedResponse->json('data.activity'), 'asset'));

        $part->update(['quantity' => 1]);
        $this->getJson('/api/asset_inventory/dashboard')->assertOk()
            ->assertJsonPath('data.value', 225)->assertJsonPath('data.stockValue', 10);
    }

    public function test_activity_uses_recorded_dates_and_actors_and_is_bounded(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        $request = AssetItemRequest::create([
            'uuid' => (string) Str::uuid(), 'item_request_id' => 'ITM-001',
            'requester_id' => $admin->id, 'assignee_id' => $admin->id,
            'requester_name' => 'Requester', 'requester_email' => $admin->email,
            'assignee_name' => 'Assignee', 'assignee_email' => $admin->email,
            'employee_number' => 'EMP-1', 'asset_type' => 'devices', 'asset_id' => 1,
            'asset_tag' => 'D1', 'asset_name' => 'Laptop', 'request_type' => 'New Assignment',
            'priority' => 'Normal', 'justification' => 'Needed', 'status' => AssetItemRequest::PENDING,
        ]);
        DB::table('asset_item_request_steps')->insert([
            'item_request_id' => $request->id, 'key' => 'manager', 'position' => 1,
            'label' => 'Manager approval', 'description' => 'Approval',
            'status' => 'approved', 'acted_at' => now(), 'approver_name' => 'Approver',
        ]);
        $form = $request->liabilityForm()->create([
            'uuid' => (string) Str::uuid(), 'assignee_id' => $admin->id,
            'employee_name' => 'Assignee', 'employee_number' => 'EMP-1', 'asset_tag' => 'D1',
            'source' => 'digital', 'status' => AssetLiabilityForm::PENDING,
            'template_version' => 'v1', 'document' => [],
        ]);
        AssetPurchaseRequest::create([
            'uuid' => (string) Str::uuid(), 'requester_id' => $admin->id, 'requester_name' => 'Requester',
            'requester_email' => $admin->email, 'item_name' => 'Laptop', 'department' => 'IT',
            'department_code' => 'IT', 'category' => 'Device', 'priority' => 'Normal', 'quantity' => 1,
            'unit_price' => 100, 'purchase_date' => now()->toDateString(), 'status' => AssetPurchaseRequest::PENDING,
        ]);
        $location = Location::create(['name' => 'North Office']);
        AssetDevice::create([
            'asset_tag' => 'NORTH-DEVICE', 'device_type' => 'Laptop', 'brand' => 'Dell',
            'status' => 'Working', 'availability' => 'Available', 'location_id' => $location->id,
        ]);
        $alertLabels = array_column($this->getJson('/api/asset_inventory/dashboard?location='.$location->id)->assertOk()->json('data.alerts'), 'label');
        $this->assertContains('Purchase requests awaiting approval', $alertLabels);
        $this->assertContains('Forms awaiting acknowledgment', $alertLabels);
        $form->update(['status' => AssetLiabilityForm::ACKNOWLEDGED, 'acknowledged_at' => now(), 'printed_name' => 'Signer']);

        $response = $this->getJson('/api/asset_inventory/dashboard?location='.$location->id)->assertOk();
        $events = collect($response->json('data.activity'))->keyBy('event');
        $this->assertSame('Requester', $events['Submitted']['actor']);
        $this->assertSame('Approver', $events['Approved · Manager approval']['actor']);
        $this->assertSame('Signer', $events['Issued']['actor']);
        $this->assertContains('Item requests awaiting approval', array_column($response->json('data.alerts'), 'label'));
        for ($i = 0; $i < 12; $i++) {
            AssetDevice::create(['asset_tag' => 'D'.$i, 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available']);
        }
        $this->assertCount(10, $this->getJson('/api/asset_inventory/dashboard')->assertOk()->json('data.activity'));
    }

    public function test_issued_returned_and_disposal_assets_stay_owned_once_without_double_counting(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        $north = Location::create(['name' => 'North Office']);
        $part = AssetPart::create(['asset_tag' => 'P1', 'name' => 'Adapter', 'part_type' => 'Adapter', 'status' => 'Working', 'quantity' => 3, 'low_stock_threshold' => 5, 'price' => 10, 'location_id' => $north->id]);
        foreach ([null, null, AssetReturn::PENDING_INSPECTION, AssetReturn::FOR_DISPOSAL, AssetReturn::RESTOCKED] as $returnStatus) {
            $this->issue($admin, 'parts', $part->id, returnStatus: $returnStatus);
        }
        $this->issue($admin, 'parts', $part->id, AssetLiabilityForm::PENDING);
        $this->issue($admin, 'parts', $part->id, AssetLiabilityForm::VOIDED);
        AssetItemRequest::create([
            'uuid' => (string) Str::uuid(), 'item_request_id' => 'ITM-001',
            'requester_id' => $admin->id, 'assignee_id' => $admin->id,
            'requester_name' => 'Requester', 'requester_email' => $admin->email,
            'assignee_name' => 'Assignee', 'assignee_email' => $admin->email,
            'employee_number' => 'EMP-1', 'asset_type' => 'parts', 'asset_id' => $part->id,
            'asset_tag' => 'P1', 'asset_name' => 'Adapter', 'request_type' => 'New Assignment',
            'priority' => 'Normal', 'justification' => 'Needed', 'status' => AssetItemRequest::APPROVED,
            'reservation_active' => true,
        ]);
        $peripheral = AssetPeripheral::create(['asset_tag' => 'H1', 'peripheral_type' => 'Headset', 'status' => 'Defective', 'quantity' => 0, 'low_stock_threshold' => 1, 'location_id' => $north->id]);
        $this->issue($admin, 'peripherals', $peripheral->id);
        $device = AssetDevice::create(['asset_tag' => 'D1', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Unavailable', 'price' => 100]);
        $this->issue($admin, 'devices', $device->id, returnStatus: AssetReturn::RESTOCKED);
        $this->issue($admin, 'devices', $device->id, returnStatus: AssetReturn::PENDING_INSPECTION);
        AssetDevice::create(['asset_tag' => 'D2', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available', 'price' => 0]);
        AssetDevice::create(['asset_tag' => 'D3', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available']);
        $deleted = AssetDevice::create(['asset_tag' => 'D4', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Assigned', 'price' => 500]);
        $this->issue($admin, 'devices', $deleted->id);
        $deleted->delete();
        $monitor = AssetMonitor::create(['asset_tag' => 'M1', 'brand' => 'AOC', 'status' => 'Out of Service', 'availability' => 'Unavailable', 'price' => 50]);
        $this->issue($admin, 'monitors', $monitor->id, returnStatus: AssetReturn::FOR_DISPOSAL);
        $other = AssetOtherAsset::create(['asset_tag' => 'O1', 'name' => 'Chair', 'category' => 'Furniture', 'status' => 'Assigned', 'assigned_to' => 'Employee', 'price' => 25]);
        $this->issue($admin, 'other_assets', $other->id);
        $this->issue($admin, 'other_assets', $other->id);
        $ledgerRows = [AssetLiabilityFormAsset::count(), AssetReturn::count()];

        $response = $this->getJson('/api/asset_inventory/dashboard')->assertOk()
            ->assertJsonPath('data.value', 245)
            ->assertJsonPath('data.stockValue', 30)
            ->assertJsonPath('data.issuedStockValue', 20)
            ->assertJsonPath('data.assignedValue', 25)
            ->assertJsonPath('data.unassignedValue', 0)
            ->assertJsonPath('data.attentionValue', 0)
            ->assertJsonPath('data.pendingInspectionValue', 110)
            ->assertJsonPath('data.pendingDisposalValue', 60)
            ->assertJsonPath('data.ownedUnits', 13)
            ->assertJsonPath('data.pricedUnits', 11)
            ->assertJsonPath('data.missingPrices', 2)
            ->assertJsonPath('data.categories.4.count', 3)
            ->assertJsonPath('data.categories.4.owned', 7)
            ->assertJsonPath('data.categories.4.issued', 2)
            ->assertJsonPath('data.categories.4.pendingInspection', 1)
            ->assertJsonPath('data.categories.4.pendingDisposal', 1)
            ->assertJsonPath('data.categories.4.value', 70)
            ->assertJsonPath('data.categories.2.count', 0)
            ->assertJsonPath('data.categories.2.owned', 1)
            ->assertJsonPath('data.categories.2.issued', 1)
            ->assertJsonPath('data.categories.2.attention', 0)
            ->assertJsonPath('data.categories.2.value', null)
            ->assertJsonPath('data.categories.3.owned', 3)
            ->assertJsonPath('data.categories.3.assigned', 0)
            ->assertJsonPath('data.categories.3.issued', null)
            ->assertJsonPath('data.categories.3.pendingInspection', 1)
            ->assertJsonPath('data.categories.3.pendingDisposal', 0)
            ->assertJsonPath('data.categories.3.missingPrices', 1)
            ->assertJsonPath('data.categories.3.value', 100)
            ->assertJsonPath('data.categories.0.pendingDisposal', 1)
            ->assertJsonPath('data.categories.0.pendingInspection', 0)
            ->assertJsonPath('data.categories.0.attention', 0)
            ->assertJsonPath('data.categories.5.owned', 1)
            ->assertJsonPath('data.categories.5.assigned', 1)
            ->assertJsonPath('data.categories.5.pendingDisposal', 0);
        $this->assertClassValuesSumToTotal($response->json('data'));
        $alerts = collect($response->json('data.alerts'))->pluck('count', 'label');
        $this->assertSame(1, $alerts['Peripherals: needs attention']);
        $this->assertSame(1, $alerts['Monitors: needs attention']);
        $this->assertSame(1, $alerts['Parts & Accessories: low or zero stock']);
        $this->assertSame(1, $alerts['Peripherals: low or zero stock']);

        $northResponse = $this->getJson('/api/asset_inventory/dashboard?location='.$north->id)->assertOk()
            ->assertJsonPath('data.value', 70)
            ->assertJsonPath('data.ownedUnits', 8)
            ->assertJsonPath('data.issuedStockValue', 20)
            ->assertJsonPath('data.pendingInspectionValue', 10)
            ->assertJsonPath('data.missingPrices', 1);
        $this->assertClassValuesSumToTotal($northResponse->json('data'));
        $unassigned = $this->getJson('/api/asset_inventory/dashboard?location=unassigned')->assertOk()
            ->assertJsonPath('data.value', 175)
            ->assertJsonPath('data.ownedUnits', 5)
            ->assertJsonPath('data.issuedStockValue', 0)
            ->assertJsonPath('data.pendingInspectionValue', 100)
            ->assertJsonPath('data.pendingDisposalValue', 50);
        $this->assertClassValuesSumToTotal($unassigned->json('data'));
        $this->assertEquals(3, $part->fresh()->quantity);
        $this->assertSame($ledgerRows, [AssetLiabilityFormAsset::count(), AssetReturn::count()]);
    }

    public function test_individual_assignment_markers_count_without_an_issuance_but_do_not_override_returns(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        AssetOtherAsset::create([
            'asset_tag' => 'O1', 'name' => 'Chair', 'category' => 'Furniture',
            'status' => 'Assigned', 'assigned_to' => null, 'price' => 25,
        ]);
        AssetMonitor::create([
            'asset_tag' => 'M1', 'brand' => 'AOC', 'status' => 'Deployed',
            'availability' => 'Available', 'price' => 50,
        ]);
        AssetDevice::create([
            'asset_tag' => 'D1', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working',
            'availability' => 'Available', 'issued_to' => 'Employee', 'price' => 100,
        ]);
        $returned = AssetOtherAsset::create([
            'asset_tag' => 'O2', 'name' => 'Desk', 'category' => 'Furniture',
            'status' => 'Assigned', 'price' => 40,
        ]);
        $this->issue($admin, 'other_assets', $returned->id, returnStatus: AssetReturn::PENDING_INSPECTION);

        $response = $this->getJson('/api/asset_inventory/dashboard')->assertOk()
            ->assertJsonPath('data.categories.5.assigned', 1)
            ->assertJsonPath('data.categories.5.pendingInspection', 1)
            ->assertJsonPath('data.categories.0.assigned', 1)
            ->assertJsonPath('data.categories.3.assigned', 1)
            ->assertJsonPath('data.assignedValue', 175)
            ->assertJsonPath('data.unassignedValue', 0)
            ->assertJsonPath('data.pendingInspectionValue', 40)
            ->assertJsonPath('data.ownedUnits', 4)
            ->assertJsonPath('data.value', 215);
        $this->assertClassValuesSumToTotal($response->json('data'));
    }

    public function test_system_unit_price_contributes_to_inventory_value(): void
    {
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum');
        AssetSystemUnit::create([
            'asset_tag' => 'S1', 'name' => 'PC', 'system_type' => 'Desktop', 'status' => 'Available', 'price' => 12500.75,
        ]);
        $this->getJson('/api/asset_inventory/dashboard')->assertOk()
            ->assertJsonPath('data.value', 12500.75)
            ->assertJsonPath('data.categories.1.value', 12500.75)
            ->assertJsonPath('data.missingPrices', 0);
    }

    public function test_legacy_system_units_are_identified_without_changing_their_records(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        $unit = fn (string $tag, string $status) => AssetSystemUnit::create(['asset_tag' => $tag, 'name' => 'PC', 'system_type' => 'Desktop', 'status' => $status]);
        $unit('S1', 'Assigned');
        $this->issue($admin, 'system_units', $unit('S2', 'Assigned')->id, returnStatus: AssetReturn::RESTOCKED);
        $this->issue($admin, 'system_units', $unit('S3', 'Assigned')->id);
        $this->issue($admin, 'system_units', $unit('S4', 'Maintenance')->id, returnStatus: AssetReturn::PENDING_INSPECTION);
        $unit('S5', 'Available');
        $before = AssetSystemUnit::orderBy('id')->get()->toArray();

        $response = $this->getJson('/api/asset_inventory/dashboard')->assertOk()
            ->assertJsonPath('data.value', 0)
            ->assertJsonPath('data.legacyAssigned', 2)
            ->assertJsonPath('data.missingPrices', 5)
            ->assertJsonPath('data.ownedUnits', 5)
            ->assertJsonPath('data.pricedUnits', 0)
            ->assertJsonPath('data.categories.1.count', 5)
            ->assertJsonPath('data.categories.1.owned', 5)
            ->assertJsonPath('data.categories.1.assigned', 3)
            ->assertJsonPath('data.categories.1.legacyAssigned', 2)
            ->assertJsonPath('data.categories.1.pendingInspection', 1)
            ->assertJsonPath('data.categories.1.attention', 0)
            ->assertJsonPath('data.categories.1.value', null)
            ->assertJsonPath('data.categories.3.legacyAssigned', null);
        $this->assertSame(1, collect($response->json('data.alerts'))->pluck('count', 'label')['System Units: needs attention']);
        $this->assertSame($before, AssetSystemUnit::orderBy('id')->get()->toArray());
    }

    public function test_missing_prices_explicit_zero_and_defective_stock_are_reported_separately(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        AssetOtherAsset::create(['asset_tag' => 'O1', 'name' => 'Chair', 'category' => 'Furniture', 'status' => 'Available', 'price' => 0]);
        AssetPeripheral::create(['asset_tag' => 'H1', 'peripheral_type' => 'Headset', 'status' => 'Active', 'quantity' => 2]);
        $part = AssetPart::create(['asset_tag' => 'P1', 'name' => 'Adapter', 'part_type' => 'Adapter', 'status' => 'Defective', 'quantity' => 2, 'price' => 15]);
        $this->issue($admin, 'parts', $part->id);

        $response = $this->getJson('/api/asset_inventory/dashboard')->assertOk()
            ->assertJsonPath('data.value', 45)
            ->assertJsonPath('data.attentionValue', 30)
            ->assertJsonPath('data.issuedStockValue', 15)
            ->assertJsonPath('data.stockValue', 0)
            ->assertJsonPath('data.unassignedValue', 0)
            ->assertJsonPath('data.missingPrices', 2)
            ->assertJsonPath('data.pricedUnits', 4)
            ->assertJsonPath('data.ownedUnits', 6)
            ->assertJsonPath('data.categories.0.owned', 0)
            ->assertJsonPath('data.categories.0.value', 0)
            ->assertJsonPath('data.categories.2.value', null)
            ->assertJsonPath('data.categories.2.missingPrices', 2)
            ->assertJsonPath('data.categories.4.attention', 2)
            ->assertJsonPath('data.categories.4.issued', 1)
            ->assertJsonPath('data.categories.4.value', 45)
            ->assertJsonPath('data.categories.5.value', 0)
            ->assertJsonPath('data.categories.5.missingPrices', 0);
        $this->assertClassValuesSumToTotal($response->json('data'));
        $this->assertSame(1, collect($response->json('data.alerts'))->pluck('count', 'label')['Parts & Accessories: needs attention']);
    }

    private function issue(User $admin, string $category, int $assetId, string $formStatus = AssetLiabilityForm::ACKNOWLEDGED, ?string $returnStatus = null): void
    {
        $form = AssetLiabilityForm::create([
            'uuid' => (string) Str::uuid(), 'assignee_id' => $admin->id, 'employee_name' => 'Employee',
            'employee_number' => 'EMP-1', 'asset_tag' => 'TAG', 'source' => 'digital', 'status' => $formStatus,
            'template_version' => AssetLiabilityForm::TEMPLATE_VERSION, 'document' => ['items' => []],
        ]);
        $issuance = AssetLiabilityFormAsset::create([
            'liability_form_id' => $form->id, 'asset_category' => $category, 'asset_id' => $assetId,
            'asset_tag' => 'TAG', 'issued_to_user_id' => $admin->id, 'issued_by' => $admin->id,
        ]);
        if ($returnStatus) {
            AssetReturn::create([
                'uuid' => (string) Str::uuid(), 'asset_liability_form_asset_id' => $issuance->id,
                'reason' => 'Resignation', 'condition' => 'Good', 'status' => $returnStatus, 'recorded_by' => $admin->id,
            ]);
        }
    }

    private function assertClassValuesSumToTotal(array $data): void
    {
        $classes = ['stockValue', 'issuedStockValue', 'assignedValue', 'unassignedValue', 'attentionValue', 'pendingInspectionValue', 'pendingDisposalValue'];
        $this->assertEqualsWithDelta($data['value'], array_sum(array_map(fn ($class) => $data[$class], $classes)), 0.001);
    }

    private function user(string $name, int $role): User
    {
        $user = new User(['name' => $name, 'email' => $name.'@example.test', 'role' => $role, 'password' => 'password']);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }
}
