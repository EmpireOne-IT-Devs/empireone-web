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
use App\Models\AssetInventory\AssetReturn;
use App\Models\AssetInventory\AssetSavedReport;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\Location;
use App\Models\User;
use App\Services\AssetReportService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class AssetReportTest extends TestCase
{
    private const SUMMARY = '/api/asset_inventory/reports/summary';

    private const GENERATE = '/api/asset_inventory/reports';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'database.default' => 'asset_report_testing',
            'database.connections.asset_report_testing' => [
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
        $migrations = [
            '2026_01_15_115932_create_locations_table.php',
            '2026_02_05_070127_create_sites_table.php',
            ...array_map('basename', glob(database_path('migrations'.DIRECTORY_SEPARATOR.'2026_11_10_*_create_asset_*_table.php'))),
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
            '2026_12_04_000000_add_site_and_location_to_asset_tables.php',
            '2027_01_01_000000_create_asset_saved_reports_table.php',
        ];
        foreach ($migrations as $migration) {
            (require database_path('migrations'.DIRECTORY_SEPARATOR.$migration))->up();
        }
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_reports_require_an_administrator(): void
    {
        $this->getJson(self::SUMMARY)->assertUnauthorized();
        $this->postJson(self::GENERATE, ['type' => 'devices', 'format' => 'csv'])->assertUnauthorized();

        $this->actingAs($this->user('employee', User::ROLE_EMPLOYEE), 'sanctum');
        $this->getJson(self::SUMMARY)->assertForbidden();
        $this->postJson(self::GENERATE, ['type' => 'devices', 'format' => 'csv'])->assertForbidden();
        $this->assertSame(0, AssetSavedReport::count());
    }

    public function test_summary_reports_live_counts_statuses_and_last_generated_dates(): void
    {
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum');
        AssetDevice::create(['asset_tag' => 'D1', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available']);
        AssetDevice::create(['asset_tag' => 'D2', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available']);
        AssetDevice::create(['asset_tag' => 'D3', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available'])->delete();
        AssetPeripheral::create(['asset_tag' => 'H1', 'peripheral_type' => 'Headset', 'status' => 'Defective', 'quantity' => 1, 'low_stock_threshold' => 0]);

        $summary = collect($this->getJson(self::SUMMARY)->assertOk()->json('data'))->keyBy('key');

        $this->assertSame(array_keys(AssetReportService::TYPES), $summary->keys()->all());
        $this->assertSame(2, $summary['devices']['count']);
        $this->assertNull($summary['devices']['lastGeneratedAt']);
        $this->assertTrue($summary['devices']['supportsLocation']);
        $this->assertFalse($summary['purchase_requests']['supportsLocation']);
        // A status that only exists on imported records is still offered as a filter.
        $this->assertSame(['Active', 'Inactive', 'Retired', 'Defective'], $summary['peripherals']['statuses']);

        Carbon::setTestNow('2027-01-05 09:30:00');
        $this->generate(['type' => 'devices', 'format' => 'csv'])->assertOk()->streamedContent();

        $summary = collect($this->getJson(self::SUMMARY)->assertOk()->json('data'))->keyBy('key');
        $this->assertSame(now()->toISOString(), $summary['devices']['lastGeneratedAt']);
        $this->assertNull($summary['monitors']['lastGeneratedAt']);
    }

    public function test_generate_streams_the_filtered_rows_and_records_the_settings(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        $north = Location::create(['name' => 'North Office']);
        $south = Location::create(['name' => 'South Office']);
        $device = fn (string $tag, array $attributes) => AssetDevice::create([
            'asset_tag' => $tag, 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working',
            'availability' => 'Available', 'location_id' => $north->id, ...$attributes,
        ]);
        $device('D-MATCH', ['brand' => '=HYPERLINK("http://example.test")', 'price' => 1500, 'purchase_date' => '2026-03-04']);
        $device('D-REPAIR', ['status' => 'For Repair']);
        $device('D-SOUTH', ['location_id' => $south->id]);
        $device('D-OLD', [])->forceFill(['created_at' => '2026-11-30 23:59:59'])->save();
        $device('D-DELETED', [])->delete();

        Carbon::setTestNow('2027-01-05 09:30:00');
        $response = $this->generate([
            'type' => 'devices', 'format' => 'csv', 'name' => '  North working laptops  ',
            'filters' => ['status' => 'Working', 'location' => $north->id, 'date_from' => '2026-12-01', 'date_to' => ''],
        ])->assertOk()->assertDownload('devices-report-2027-01-05.csv');
        $this->assertStringStartsWith('text/csv', $response->headers->get('content-type'));

        $rows = $this->csv($response);
        $this->assertSame([
            'Asset Tag', 'Serial Number', 'Device Type', 'Brand', 'Model', 'Status', 'Availability', 'Condition',
            'Price', 'Purchase Date', 'Issued To', 'Site', 'Location', 'Date Added',
        ], $rows[0]);
        $this->assertCount(2, $rows);
        $match = array_combine($rows[0], $rows[1]);
        $this->assertSame('D-MATCH', $match['Asset Tag']);
        $this->assertSame('\'=HYPERLINK("http://example.test")', $match['Brand']);
        $this->assertSame('1500.00', $match['Price']);
        $this->assertSame('2026-03-04', $match['Purchase Date']);
        $this->assertSame('North Office', $match['Location']);

        $saved = AssetSavedReport::sole();
        $this->assertSame('North working laptops', $saved->name);
        $this->assertSame('devices', $saved->report_type);
        $this->assertEquals(['status' => 'Working', 'location' => $north->id, 'date_from' => '2026-12-01'], $saved->filters);
        $this->assertSame('csv', $saved->format);
        $this->assertSame($admin->id, $saved->user_id);
        $this->assertTrue(now()->equalTo($saved->last_generated_at));

        $unassigned = $this->generate(['type' => 'devices', 'format' => 'csv', 'filters' => ['location' => 'unassigned']]);
        $unassigned->assertUnprocessable()->assertJsonValidationErrors('filters');
        $this->assertSame(1, AssetSavedReport::count());
    }

    public function test_every_report_type_exports_its_records(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $employee = $this->user('employee', User::ROLE_EMPLOYEE);
        $this->actingAs($admin, 'sanctum');
        Carbon::setTestNow('2027-01-05 09:30:00');

        $device = AssetDevice::create(['asset_tag' => 'D1', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Assigned']);
        AssetSystemUnit::create(['asset_tag' => 'S1', 'name' => 'PC', 'system_type' => 'Desktop', 'status' => 'Assigned', 'station' => 'Desk A']);
        AssetMonitor::create(['asset_tag' => 'M1', 'brand' => 'AOC', 'status' => 'Available', 'availability' => 'Available']);
        AssetPeripheral::create(['asset_tag' => 'H1', 'peripheral_type' => 'Headset', 'status' => 'Active', 'quantity' => 3, 'low_stock_threshold' => 1]);
        AssetPart::create(['asset_tag' => 'P1', 'name' => 'Adapter', 'part_type' => 'Adapter', 'status' => 'Working', 'quantity' => 2, 'low_stock_threshold' => 2]);
        AssetOtherAsset::create(['asset_tag' => 'O1', 'name' => 'Chair', 'category' => 'Furniture', 'status' => 'Available']);
        AssetPurchaseRequest::create([
            'uuid' => (string) Str::uuid(), 'requester_id' => $admin->id, 'requester_name' => 'Admin',
            'requester_email' => 'admin@example.test', 'item_name' => 'Laptops', 'department' => 'IT',
            'department_code' => 'IT', 'category' => 'Hardware', 'priority' => 'High', 'quantity' => 2,
            'unit_price' => 1000, 'purchase_date' => '2027-01-02', 'status' => AssetPurchaseRequest::PENDING,
        ]);
        $itemRequest = AssetItemRequest::create([
            'uuid' => (string) Str::uuid(), 'item_request_id' => 'IR-0001', 'requester_id' => $admin->id,
            'assignee_id' => $employee->id, 'requester_name' => 'Admin', 'requester_email' => 'admin@example.test',
            'assignee_name' => 'Employee', 'assignee_email' => 'employee@example.test', 'employee_number' => 'E-1',
            'asset_type' => 'devices', 'asset_id' => $device->id, 'asset_tag' => 'D1', 'asset_name' => 'Dell Laptop',
            'request_type' => 'New Assignment', 'priority' => 'Normal', 'justification' => 'Needed',
            'status' => AssetItemRequest::ISSUED,
        ]);
        $form = AssetLiabilityForm::create([
            'uuid' => (string) Str::uuid(), 'item_request_id' => $itemRequest->id, 'assignee_id' => $employee->id,
            'employee_name' => 'Employee', 'employee_number' => 'E-1', 'asset_tag' => 'D1', 'source' => 'digital',
            'status' => AssetLiabilityForm::ACKNOWLEDGED, 'template_version' => AssetLiabilityForm::TEMPLATE_VERSION,
            'document' => ['items' => []], 'issue_date' => '2027-01-03', 'acknowledged_at' => '2027-01-03 08:00:00',
        ]);
        $issuance = $form->assets()->create([
            'asset_category' => 'devices', 'asset_id' => $device->id, 'asset_tag' => 'D1',
            'issued_to_user_id' => $employee->id, 'issued_by' => $admin->id,
        ]);
        AssetReturn::create([
            'uuid' => (string) Str::uuid(), 'asset_liability_form_asset_id' => $issuance->id, 'reason' => 'Upgrade',
            'condition' => 'Good', 'status' => AssetReturn::PENDING_INSPECTION, 'recorded_by' => $admin->id,
        ]);

        $expected = [
            'devices' => ['Asset Tag' => 'D1', 'Availability' => 'Assigned', 'Date Added' => '2027-01-05'],
            'system_units' => ['Asset Tag' => 'S1', 'Station' => 'Desk A'],
            'monitors' => ['Asset Tag' => 'M1', 'Brand' => 'AOC'],
            'peripherals' => ['Asset Tag' => 'H1', 'Quantity' => '3', 'Low Stock Threshold' => '1'],
            'parts' => ['Asset Tag' => 'P1', 'Part Type' => 'Adapter'],
            'other_assets' => ['Asset Tag' => 'O1', 'Category' => 'Furniture'],
            'device_returns' => ['Asset Tag' => 'D1', 'Category' => 'Devices', 'Employee' => 'Employee', 'Reason' => 'Upgrade', 'Date Inspected' => ''],
            'purchase_requests' => ['Request ID' => 'PR-001', 'Item' => 'Laptops', 'Unit Price' => '1000.00'],
            'item_requests' => ['Request ID' => 'IR-0001', 'Assignee' => 'Employee', 'Status' => 'Issued'],
            'liability_forms' => [
                'Reference' => $form->reference(), 'Employee' => 'Employee', 'Source' => 'Digital',
                'Issue Date' => '2027-01-03', 'Date Acknowledged' => '2027-01-03',
            ],
        ];
        $this->assertSame(array_keys(AssetReportService::TYPES), array_keys($expected));

        foreach ($expected as $type => $values) {
            $rows = $this->csv($this->generate(['type' => $type, 'format' => 'csv'])->assertOk());
            $this->assertCount(2, $rows, $type);
            $row = array_combine($rows[0], $rows[1]);
            foreach ($values as $column => $value) {
                $this->assertSame($value, $row[$column], "$type: $column");
            }
        }
        $this->assertSame(array_keys($expected), AssetSavedReport::orderBy('id')->pluck('report_type')->all());
        $this->assertSame('Liability Forms — Jan 5, 2027', AssetSavedReport::latest('id')->value('name'));
    }

    public function test_invalid_report_settings_are_rejected_without_recording_a_report(): void
    {
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum');
        AssetDevice::create(['asset_tag' => 'D1', 'device_type' => 'Laptop', 'brand' => 'Dell', 'status' => 'Working', 'availability' => 'Available']);
        $location = Location::create(['name' => 'North Office']);
        $invalid = [
            'type' => [['type' => 'employees', 'format' => 'csv']],
            'format' => [['type' => 'devices', 'format' => 'docx']],
            'name' => [['type' => 'devices', 'format' => 'csv', 'name' => str_repeat('a', 151)]],
            'filters' => [['type' => 'devices', 'format' => 'csv', 'filters' => ['search' => 'Dell']]],
            // "Deployed" is a monitor status, not a device status.
            'filters.status' => [['type' => 'devices', 'format' => 'csv', 'filters' => ['status' => 'Deployed']]],
            'filters.location' => [
                ['type' => 'devices', 'format' => 'csv', 'filters' => ['location' => 999999]],
                ['type' => 'purchase_requests', 'format' => 'csv', 'filters' => ['location' => $location->id]],
            ],
            'filters.date_from' => [['type' => 'devices', 'format' => 'csv', 'filters' => ['date_from' => '01/05/2027']]],
            'filters.date_to' => [['type' => 'devices', 'format' => 'csv', 'filters' => ['date_from' => '2027-01-05', 'date_to' => '2027-01-04']]],
        ];

        foreach ($invalid as $field => $payloads) {
            foreach ($payloads as $payload) {
                $this->generate($payload)->assertUnprocessable()->assertJsonValidationErrors($field);
            }
        }
        $this->assertSame(0, AssetSavedReport::count());

        // An end date on its own is a valid filter.
        $this->generate(['type' => 'devices', 'format' => 'csv', 'filters' => ['date_to' => now()->toDateString()]])
            ->assertOk()->streamedContent();
        $this->assertSame(1, AssetSavedReport::count());
    }

    public function test_saved_report_actions_require_an_administrator(): void
    {
        $report = $this->savedReport($this->user('admin', User::ROLE_ADMIN));
        $base = self::GENERATE.'/'.$report->uuid;

        $this->actingAs($this->user('employee', User::ROLE_EMPLOYEE), 'sanctum');
        $this->getJson(self::GENERATE)->assertForbidden();
        $this->getJson($base.'/rows')->assertForbidden();
        $this->getJson($base.'/download')->assertForbidden();
        $this->postJson($base.'/regenerate')->assertForbidden();
        $this->deleteJson($base)->assertForbidden();
        $this->assertModelExists($report);
    }

    public function test_saved_reports_are_listed_newest_first_with_readable_scope(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        $north = Location::create(['name' => 'North Office']);
        $older = $this->savedReport($admin, ['name' => 'Older', 'last_generated_at' => '2027-01-01 08:00:00']);
        $this->savedReport($admin, ['name' => 'Newest', 'filters' => ['status' => 'Working', 'location' => $north->id], 'last_generated_at' => '2027-01-03 08:00:00']);
        $this->savedReport($admin, ['name' => 'Unassigned', 'filters' => ['location' => 'unassigned'], 'last_generated_at' => '2027-01-02 08:00:00']);

        $response = $this->getJson(self::GENERATE.'?per_page=2')->assertOk()
            ->assertJsonPath('meta.total', 3)->assertJsonPath('meta.last_page', 2);
        $this->assertSame(['Newest', 'Unassigned'], array_column($response->json('data'), 'name'));
        $response->assertJsonPath('data.0.locationName', 'North Office')
            ->assertJsonPath('data.0.typeLabel', 'Devices')
            ->assertJsonPath('data.0.createdBy', 'admin')
            ->assertJsonPath('data.0.filters.status', 'Working')
            ->assertJsonPath('data.1.locationName', 'Unassigned');

        $this->getJson(self::GENERATE.'?page=2&per_page=2')->assertOk()->assertJsonPath('data.0.id', $older->uuid);
        $this->getJson(self::GENERATE.'?per_page=500')->assertUnprocessable()->assertJsonValidationErrors('per_page');
    }

    public function test_saved_report_preview_download_regenerate_and_delete_rerun_the_saved_filters(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        foreach (['D1' => 'Working', 'D2' => 'Working', 'D3' => 'For Repair'] as $tag => $status) {
            AssetDevice::create(['asset_tag' => $tag, 'device_type' => 'Laptop', 'brand' => '=Dell', 'status' => $status, 'availability' => 'Available']);
        }
        $report = $this->savedReport($admin, ['filters' => ['status' => 'Working'], 'last_generated_at' => '2027-01-01 08:00:00']);
        $base = self::GENERATE.'/'.$report->uuid;

        $preview = $this->getJson($base.'/rows?per_page=1')->assertOk()
            ->assertJsonPath('meta.total', 2)->assertJsonPath('report.id', $report->uuid);
        $this->assertSame('Asset Tag', $preview->json('columns.0'));
        $row = array_combine($preview->json('columns'), $preview->json('data.0.cells'));
        // The preview shows stored values; only CSV cells are formula-escaped.
        $this->assertSame(['D1', '=Dell'], [$row['Asset Tag'], $row['Brand']]);

        Carbon::setTestNow('2027-01-05 09:30:00');
        $download = $this->get($base.'/download')->assertOk()->assertDownload('devices-report-2027-01-05.csv');
        $this->assertSame(['D1', 'D2'], array_column(array_slice($this->csv($download), 1), 0));
        $this->assertSame('2027-01-01 08:00:00', $report->fresh()->last_generated_at->toDateTimeString());

        $regenerate = $this->post($base.'/regenerate')->assertOk();
        $this->assertCount(3, $this->csv($regenerate));
        $this->assertTrue(now()->equalTo($report->fresh()->last_generated_at));
        $this->assertSame(1, AssetSavedReport::count());

        AssetDevice::query()->update(['status' => 'Defective']);
        $this->postJson($base.'/regenerate')->assertUnprocessable()->assertJsonValidationErrors('filters');

        $this->deleteJson($base)->assertNoContent();
        $this->assertModelMissing($report);
        $this->getJson($base.'/rows')->assertNotFound();
    }

    public function test_browser_formats_return_structured_rows_and_reuse_saved_settings(): void
    {
        $admin = $this->user('admin', User::ROLE_ADMIN);
        $this->actingAs($admin, 'sanctum');
        AssetDevice::create([
            'asset_tag' => 'D1', 'device_type' => 'Laptop', 'brand' => 'Dell',
            'status' => 'Working', 'availability' => 'Available',
        ]);

        Carbon::setTestNow('2027-01-05 09:30:00');
        $generated = $this->generate([
            'type' => 'devices', 'format' => 'xlsx', 'name' => 'Devices export',
        ])->assertOk();
        $data = json_decode($generated->streamedContent(), true, flags: JSON_THROW_ON_ERROR);

        $this->assertStringStartsWith('application/json', $generated->headers->get('content-type'));
        $this->assertSame('Asset Tag', $data['columns'][0]);
        $this->assertSame('D1', $data['data'][0]['cells'][0]);
        $this->assertSame('Devices export', $data['report']['name']);
        $this->assertSame('xlsx', $data['report']['format']);

        $report = AssetSavedReport::sole();
        $base = self::GENERATE.'/'.$report->uuid;
        $downloaded = $this->get($base.'/download?format=pdf')->assertOk();
        $downloadData = json_decode($downloaded->streamedContent(), true, flags: JSON_THROW_ON_ERROR);
        $this->assertSame('D1', $downloadData['data'][0]['cells'][0]);
        $this->assertTrue(now()->equalTo($report->fresh()->last_generated_at));

        Carbon::setTestNow('2027-01-06 10:00:00');
        $regenerated = $this->post($base.'/regenerate')->assertOk();
        $regeneratedData = json_decode($regenerated->streamedContent(), true, flags: JSON_THROW_ON_ERROR);
        $this->assertSame('xlsx', $regeneratedData['report']['format']);
        $this->assertTrue(now()->equalTo($report->fresh()->last_generated_at));
    }

    public function test_pdf_export_rejects_reports_over_its_browser_row_limit(): void
    {
        $this->actingAs($this->user('admin', User::ROLE_ADMIN), 'sanctum');
        for ($index = 0; $index <= 2000; $index++) {
            AssetDevice::create([
                'asset_tag' => "D{$index}", 'device_type' => 'Laptop', 'brand' => 'Dell',
                'status' => 'Working', 'availability' => 'Available',
            ]);
        }

        $this->generate(['type' => 'devices', 'format' => 'pdf'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('format');
        $this->assertSame(0, AssetSavedReport::count());
    }

    private function savedReport(User $user, array $attributes = []): AssetSavedReport
    {
        return AssetSavedReport::create([
            'uuid' => (string) Str::uuid(), 'name' => 'Devices', 'report_type' => 'devices', 'filters' => [],
            'format' => 'csv', 'user_id' => $user->id, 'last_generated_at' => now(), ...$attributes,
        ]);
    }

    private function generate(array $payload): TestResponse
    {
        return $this->postJson(self::GENERATE, $payload);
    }

    private function csv(TestResponse $response): array
    {
        return array_map('str_getcsv', preg_split('/\r?\n/', trim($response->streamedContent())));
    }

    private function user(string $name, int $role): User
    {
        $user = new User(['name' => $name, 'email' => $name.'@example.test', 'role' => $role, 'password' => 'password']);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }
}
