<?php

namespace Tests\Feature;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetPurchaseRequest;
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
            '2026_11_21_000000_create_asset_item_requests_tables.php',
            '2026_11_21_000001_create_asset_liability_forms_table.php',
            '2026_11_18_230000_create_asset_purchase_requests_tables.php',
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
            ->assertJsonPath('data.categories.5.assigned', 1);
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
            ->assertJsonPath('data.missingPrices', 1);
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

    private function user(string $name, int $role): User
    {
        $user = new User(['name' => $name, 'email' => $name.'@example.test', 'role' => $role, 'password' => 'password']);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }
}
