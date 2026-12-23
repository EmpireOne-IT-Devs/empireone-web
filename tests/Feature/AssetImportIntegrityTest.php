<?php

namespace Tests\Feature;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\Location;
use App\Models\Site;
use App\Services\AssetImportClassifier;
use App\Services\AssetImportAiAdvisor;
use App\Services\AssetImportService;
use App\Services\AssetUsageGuard;
use App\Services\AssetDeviceImportService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AssetImportIntegrityTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'asset_import_testing',
            'database.connections.asset_import_testing' => [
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
        (require database_path('migrations/2026_12_04_000000_add_site_and_location_to_asset_tables.php'))->up();
        (require database_path('migrations/2026_11_21_000000_create_asset_item_requests_tables.php'))->up();
        (require database_path('migrations/2026_11_21_000001_create_asset_liability_forms_table.php'))->up();
        (require database_path('migrations/2026_12_15_000001_make_asset_tags_nullable.php'))->up();
        (require database_path('migrations/2026_12_22_201500_add_historical_inventory_fields.php'))->up();
    }

    public function test_classifier_maps_statuses_to_existing_category_values(): void
    {
        $classifier = app(AssetImportClassifier::class);
        $cases = [
            ['devices', 'Laptop', 'Good', 'Working'],
            ['monitors', 'Monitor', 'Damaged', 'Out of Service'],
            ['parts', 'Laptop', 'For Repair', 'For Repair'],
            ['peripherals', 'Mouse', 'Working', 'Active'],
            ['other_assets', 'UPS', 'Damaged', 'In Maintenance'],
            ['system_units', 'PC', 'Good', 'Available'],
        ];

        foreach ($cases as [$module, $unit, $sourceStatus, $expectedStatus]) {
            [$payload, $errors] = $classifier->normalize($module, [
                'unit' => $unit,
                'asset_tag' => 'TAG-'.$module,
                'brand' => 'Example',
                'status' => $sourceStatus,
                'account' => 'Stock',
            ]);

            $this->assertSame([], $errors, $module);
            $this->assertSame($expectedStatus, $payload['status'], $module);
        }
    }

    public function test_undetermined_purchase_dates_do_not_block_stock_or_bypass_review(): void
    {
        $classifier = app(AssetImportClassifier::class);
        $validator = app(\App\Services\AssetImportRowValidator::class);
        $row = [
            'unit' => 'Monitor', 'asset_tag' => 'TEST-1', 'model' => 'HP',
            'status' => 'Good', 'nature' => 'Dedicated', 'date_purchased' => ' Undetermined ',
            'remarks' => 'Stock',
        ];

        foreach ([[], ['status' => 'Assigned'], ['issued_to' => 'Employee'], ['remarks' => 'Operations', 'status' => 'Deployed']] as $changes) {
            [$payload, $errors] = $classifier->normalize('monitors', [...$row, ...$changes]);
            $this->assertSame([], $errors);
            $this->assertNull($payload['purchase_date']);
            $checked = $validator->inspect(AssetMonitor::class, $payload, 2);
            $this->assertSame([], $checked['errors']);
            $this->assertSame(isset($changes['issued_to']), $checked['review'] !== null);
            $this->assertSame($changes !== [], $checked['hold']);
        }

        [, $errors] = $classifier->normalize('monitors', [...$row, 'date_purchased' => 'bad date']);
        $this->assertContains("Purchase date 'bad date' is not valid.", $errors);
    }

    public function test_http_import_registers_historical_units_but_never_issues_them(): void
    {
        config(['services.ai.api_key' => null]);
        $this->actingAs(new \App\Models\User(['role' => \App\Models\User::ROLE_ADMIN]), 'sanctum');
        $site = $this->site();
        $base = ['unit' => 'PC', 'status' => 'Good', 'remarks' => 'Operations', 'worksheet' => 'System Unit'];
        $rows = [
            [...$base, 'asset_tag' => 'PC01'],
            [...$base, 'asset_tag' => 'PC02', 'availability' => 'Assigned'],
            [...$base, 'asset_tag' => 'SCADMINUPS004', 'status' => 'Assigned'],
            [...$base, 'asset_tag' => 'PC04', 'remarks' => 'Stock', 'availability' => 'Assigned'],
            [...$base, 'asset_tag' => 'PC05', 'remarks' => 'Stock', 'status' => 'Damage'],
            [...$base, 'asset_tag' => 'PC06', 'remarks' => 'Stock'],
            [...$base, 'asset_tag' => 'PC07', 'issued_to' => 'Employee'],
        ];
        $preview = $this->postJson('/api/asset_inventory/import/analyze', ['rows' => $rows])
            ->assertOk()->json('rows');
        $this->assertSame([...array_fill(0, 6, 'ready'), 'review'], array_column($preview, 'status'));
        $this->assertSame([true, true, true, true, true, false, true], array_column($preview, 'held'));
        $this->assertFalse($preview[2]['confirm'] ?? false);
        $this->assertStringContainsString('Tag suggests UPS', implode(' ', $preview[2]['warnings']));

        $this->postJson('/api/asset_inventory/import/commit', [
            'siteId' => $site->id,
            'modules' => ['system_units' => ['rows' => array_column($preview, 'payload')]],
        ])->assertOk()->assertJsonPath('modules.system_units.imported', 6)
            ->assertJsonPath('modules.system_units.rows.6.result', 'review');
        $this->assertSame(5, AssetSystemUnit::where('import_hold', true)->count());
        $this->assertDatabaseMissing('asset_system_units', ['asset_tag' => 'PC07']);
        $this->assertDatabaseCount('asset_item_requests', 0);
        $this->assertDatabaseCount('asset_liability_forms', 0);
    }

    public function test_account_monitors_register_without_issuing_or_restocking_them(): void
    {
        $classifier = app(AssetImportClassifier::class);
        $row = ['unit' => 'Monitor', 'asset_tag' => 'REG-1', 'sn' => 'SN-1', 'status' => 'Good',
            'remarks' => 'Operations', 'nature' => 'Dedicated', 'date_purchased' => 'Undetermined'];
        [$payload, $errors, $warnings] = $classifier->normalize('monitors', $row);
        $this->assertSame([], $errors);
        $this->assertStringContainsString('Unknown', implode(' ', $warnings));
        [$damaged] = $classifier->normalize('monitors', [
            ...$row, 'asset_tag' => 'REG-2', 'sn' => 'SN-2', 'remarks' => 'Stock', 'status' => 'Damage',
        ]);
        $site = $this->site();
        $result = app(AssetImportService::class)->import(AssetMonitor::class, [
            $payload, $damaged, [...$payload, 'asset_tag' => 'REG-3'],
            [...$payload, 'availability' => 'Available'],
            [...$payload, 'issued_to' => 'Employee'],
            [...$damaged, 'availability' => 'Available'],
        ], $site->id);
        $this->assertSame(['imported', 'imported', 'skipped', 'review', 'review', 'review'], array_column($result['rows'], 'result'));
        $this->assertSame('Duplicate serial number', $result['rows'][2]['reason']);
        $monitor = AssetMonitor::where('asset_tag', 'REG-1')->sole();
        $this->assertSame('Unknown', $monitor->brand);
        $this->assertSame('Operations', $monitor->account);
        $this->assertSame('Dedicated', $monitor->nature);
        $this->assertSame((int) $site->id, (int) $monitor->site_id);
        $this->assertNull($monitor->issued_to);
        $this->assertNull($monitor->received_by);
        $this->assertSame(2, AssetMonitor::where('availability', 'Unavailable')->count());
        $this->assertSame('Out of Service', AssetMonitor::where('asset_tag', 'REG-2')->sole()->status);
    }

    public function test_peripheral_sheet_preserves_combined_brand_column(): void
    {
        $classifier = app(AssetImportClassifier::class);
        $row = ['item' => 'Web Cam', 'asset_tag' => 'CAM-1', 'model_|_brand' => 'A4Tech', 'status' => 'Available'];
        [$payload, $errors] = $classifier->normalize($classifier->route($row), $row);
        $this->assertSame([], $errors);
        $this->assertSame('A4Tech', $payload['brand']);
    }

    public function test_ai_batches_unique_hints_and_reuses_advice_without_exposing_identifiers(): void
    {
        config(['services.ai.api_key' => 'test', 'services.ai.base_url' => 'https://ai.example.test']);
        Http::fake(function (HttpRequest $request) {
            $sample = json_decode(explode("Rows:\n", $request['messages'][1]['content'])[1], true);
            $this->assertLessThanOrEqual(40, count($sample));
            $this->assertStringNotContainsString('PRIVATE', $request->body());
            $answers = [];
            foreach ($sample as $index => $hint) {
                $this->assertTrue($hint['has_serial_number'] && $hint['in_stock']);
                $this->assertSame("Example {$index}", $hint['brand']);
                $answers[$index] = ['module' => 'monitors'];
            }
            $answers[999] = ['module' => 'devices'];

            return Http::response(['choices' => [['message' => ['content' => json_encode($answers)]]]]);
        });
        $rows = [];
        foreach (range(0, 40) as $i) {
            $rows[] = ['model_|_brand' => "Example {$i}", 'remarks' => 'Stock', 'sn' => "PRIVATE-{$i}", 'notes' => 'PRIVATE'];
        }
        $rows[] = [...$rows[0], 'sn' => 'PRIVATE-OTHER'];
        $result = app(AssetImportAiAdvisor::class)->advise($rows);
        Http::assertSentCount(2);
        $this->assertCount(42, $result);
        $this->assertSame('monitors', $result[40]['module']);
        $this->assertSame($result[0], $result[41]);
        $this->assertArrayNotHasKey(999, $result);
    }

    public function test_ai_failure_does_not_discard_other_batches_or_accept_invalid_categories(): void
    {
        config(['services.ai.api_key' => 'test', 'services.ai.base_url' => 'https://ai.example.test']);
        Http::fakeSequence()
            ->pushStatus(503)
            ->push(['choices' => [['message' => ['content' => '{"40":{"module":"other"},"41":{"module":"devices"}}']]]]);
        $result = app(AssetImportAiAdvisor::class)->advise(array_map(fn ($i) => ['unit' => "Unit {$i}"], range(0, 42)));
        $this->assertSame([41 => ['module' => 'devices', 'warning' => null]], $result);
    }

    public function test_available_reference_requires_matching_status_and_safe_notes(): void
    {
        $classifier = app(AssetImportClassifier::class);
        $validator = app(\App\Services\AssetImportRowValidator::class);
        $row = ['item' => 'Web Cam', 'status' => 'Available', 'account' => 'Available', 'worksheet' => 'Web Cam'];
        foreach ([[], ['account' => 'Operations'], ['status' => 'Assigned'], ['extra_notes' => 'Returned damaged'], ['notes' => 'Defective microphone']] as $changes) {
            [$payload] = $classifier->normalize('peripherals', [...$row, ...$changes]);
            $checked = $validator->inspect(AssetPeripheral::class, $payload, 2);
            $this->assertSame([], $checked['errors']);
            $this->assertSame($changes !== [], $checked['hold']);
            $this->assertSame('Web Cam', $checked['source']['worksheet']);
        }
        $this->assertSame('UPS', $classifier->tagConflict(['asset_tag' => 'SCADMINUPS004'], 'system_units'));
    }

    public function test_ai_advisor_sends_only_minimized_classification_data(): void
    {
        config([
            'services.ai.api_key' => 'test-key',
            'services.ai.base_url' => 'https://ai.example.test',
            'services.ai.model' => 'test-model',
        ]);
        Http::fake([
            '*chat/completions' => Http::response([
                'choices' => [[
                    'message' => ['content' => '{"7":{"module":"devices","warning":null}}'],
                ]],
            ]),
        ]);

        $result = app(AssetImportAiAdvisor::class)->advise([
            7 => [
                'unit' => 'Laptop',
                'item' => 'ThinkPad',
                'device_type' => 'Laptop',
                'asset_type' => 'Computer',
                'type' => 'Notebook',
                'brand' => 'Example',
                'model' => str_repeat('M', 180),
                'status' => 'Working',
                'account' => 'Operations',
                'asset_tag' => 'PRIVATE-ASSET-TAG',
                'serial_number' => 'PRIVATE-SERIAL',
                'issued_to' => 'PRIVATE-EMPLOYEE',
                'received_by' => 'PRIVATE-RECIPIENT',
                'remarks' => 'PRIVATE-REMARKS',
                'sourceRow' => 80,
            ],
        ]);

        $this->assertSame([7 => ['module' => 'devices', 'warning' => null]], $result);
        Http::assertSent(function (HttpRequest $request): bool {
            $data = $request->data();
            $messages = $data['messages'] ?? [];
            $prompt = $messages[1]['content'] ?? '';
            $rowsOffset = strpos($prompt, "Rows:\n");
            $rows = $rowsOffset === false
                ? null
                : json_decode(substr($prompt, $rowsOffset + strlen("Rows:\n")), true);

            if (! is_array($rows) || ! isset($rows['7'])) {
                return false;
            }

            $safeRow = $rows['7'];
            $this->assertSame([
                'unit', 'item', 'device_type', 'asset_type', 'type', 'brand', 'model', 'status',
                'in_stock', 'has_asset_tag', 'has_serial_number',
            ], array_keys($safeRow));
            $this->assertSame(150, strlen($safeRow['model']));
            $this->assertFalse($safeRow['in_stock']);
            $this->assertTrue($safeRow['has_asset_tag']);
            $this->assertTrue($safeRow['has_serial_number']);

            foreach (['PRIVATE-ASSET-TAG', 'PRIVATE-SERIAL', 'PRIVATE-EMPLOYEE', 'PRIVATE-RECIPIENT', 'PRIVATE-REMARKS', 'Operations'] as $privateValue) {
                $this->assertStringNotContainsString($privateValue, $request->body());
            }

            return true;
        });
    }

    public function test_import_keeps_valid_rows_and_reports_invalid_and_duplicate_rows(): void
    {
        $site = $this->site();
        $result = app(AssetImportService::class)->import(AssetPeripheral::class, [
            [
                'asset_tag' => 'IMPORT-VALID',
                'serial_number' => 'SERIAL-VALID',
                'peripheral_type' => 'Mouse',
                'quantity' => 1,
                'status' => 'Active',
                'account' => 'Stock',
                'uuid' => 'client-controlled-uuid',
                'sourceRow' => 8,
                'site_id' => 99999,
                'location_id' => 99999,
                'location' => 'Untrusted location',
            ],
            [
                'asset_tag' => 'IMPORT-INVALID',
                'quantity' => 1,
                'status' => 'Active',
                'account' => 'Stock',
                'sourceRow' => 10,
            ],
            [
                'asset_tag' => 'IMPORT-VALID',
                'peripheral_type' => 'Mouse',
                'quantity' => 1,
                'status' => 'Active',
                'account' => 'Stock',
                'sourceRow' => 12,
            ],
        ], $site->id);

        $this->assertSame(1, $result['imported']);
        $this->assertSame(['imported', 'invalid', 'skipped'], array_column($result['rows'], 'result'));
        $this->assertSame([8, 10, 12], array_column($result['rows'], 'sourceRow'));
        $this->assertSame('peripherals', $result['rows'][0]['category']);
        $this->assertSame('Duplicate asset tag', $result['rows'][2]['reason']);

        $asset = AssetPeripheral::sole();
        $this->assertNotSame('client-controlled-uuid', $asset->uuid);
        $this->assertSame((string) $site->id, (string) $asset->site_id);
        $this->assertSame((string) $site->location_id, (string) $asset->location_id);
        $this->assertSame('Import Location', $asset->location);
    }

    public function test_device_import_keeps_valid_rows_and_reports_invalid_and_duplicate_rows(): void
    {
        $site = $this->site();
        $result = app(AssetDeviceImportService::class)->import([
            [
                'asset_tag' => 'DEVICE-VALID',
                'serial_number' => 'DEVICE-SERIAL-1',
                'device_type' => 'Laptop',
                'brand' => 'Example',
                'status' => 'Working',
                'availability' => 'Available',
                'account' => 'Stock',
                'site' => 'Desk A',
                'location' => 'Untrusted location',
                'site_id' => 99999,
                'location_id' => 99999,
                'sourceRow' => 8,
            ],
            [
                'asset_tag' => '',
                'serial_number' => '',
                'device_type' => 'Laptop',
                'brand' => 'Example',
                'status' => 'Working',
                'availability' => 'Available',
                'account' => 'Stock',
                'sourceRow' => 10,
            ],
            [
                'asset_tag' => 'DEVICE-VALID',
                'device_type' => 'Laptop',
                'brand' => 'Example',
                'status' => 'Working',
                'availability' => 'Available',
                'account' => 'Stock',
                'sourceRow' => 12,
            ],
            [
                'asset_tag' => 'DEVICE-SECOND',
                'device_type' => 'Laptop',
                'brand' => 'Example',
                'status' => 'Working',
                'availability' => 'Available',
                'account' => 'Stock',
                'sourceRow' => 14,
            ],
        ], $site->id);

        $this->assertSame(3, $result['imported']);
        $this->assertSame(['imported', 'imported', 'skipped', 'imported'], array_column($result['rows'], 'result'));
        $this->assertSame([8, 10, 12, 14], array_column($result['rows'], 'sourceRow'));
        $this->assertSame(['devices', 'devices', 'devices', 'devices'], array_column($result['rows'], 'category'));
        $this->assertSame('Duplicate asset tag', $result['rows'][2]['reason']);
        $this->assertSame(3, AssetDevice::count());

        $asset = AssetDevice::where('asset_tag', 'DEVICE-VALID')->firstOrFail();
        $this->assertSame('Desk A', $asset->site);
        $this->assertSame('Import Location', $asset->location);
        $this->assertSame((string) $site->id, (string) $asset->site_id);
        $this->assertSame((string) $site->location_id, (string) $asset->location_id);
    }

    public function test_historical_and_defective_assets_are_held_without_issuing(): void
    {
        $service = app(AssetImportService::class);
        $system = $service->import(AssetSystemUnit::class, [[
            'asset_tag' => 'SYSTEM-ASSIGNED',
            'name' => 'Desktop',
            'system_type' => 'Desktop',
            'status' => 'Assigned',
            'account' => 'Operations',
            'sourceRow' => 4,
        ]]);
        $device = $service->import(AssetDevice::class, [[
            'asset_tag' => 'DEVICE-NON-STOCK',
            'device_type' => 'Desktop',
            'brand' => 'Example',
            'status' => 'Working',
            'availability' => 'Available',
            'account' => 'Operations',
            'sourceRow' => 5,
        ]]);
        $part = $service->import(AssetPart::class, [[
            'asset_tag' => 'PART-DEFECTIVE',
            'name' => 'Adapter',
            'part_type' => 'Adapter',
            'quantity' => 1,
            'status' => 'Defective',
            'account' => 'Stock',
            'sourceRow' => 6,
        ]]);
        $peripheral = $service->import(AssetPeripheral::class, [[
            'asset_tag' => 'PERIPHERAL-DEFECTIVE',
            'peripheral_type' => 'Mouse',
            'quantity' => 1,
            'status' => 'Defective',
            'account' => 'Stock',
            'sourceRow' => 7,
        ]]);

        foreach ([$system, $part, $peripheral] as $result) {
            $this->assertSame(1, $result['imported']);
        }
        $this->assertSame('review', $device['rows'][0]['result']);
        $this->assertTrue((bool) AssetSystemUnit::sole()->import_hold);
        $this->assertSame(0, AssetDevice::count());
        $this->assertTrue((bool) AssetPart::sole()->import_hold);
        $this->assertTrue((bool) AssetPeripheral::sole()->import_hold);
    }

    public function test_historical_inventory_is_individual_and_never_becomes_issuable_by_omitting_identifiers(): void
    {
        $site = $this->site();
        $classifier = app(AssetImportClassifier::class);
        $service = app(AssetImportService::class);
        $uuids = [];
        foreach (['Tablet', 'PC', 'Monitor', 'UPS', 'Laptop', 'Headset'] as $unit) {
            $module = $classifier->route(['unit' => $unit]);
            $model = \App\Services\AssetInventorySearch::modelForCategory($module);
            foreach ([['N/A', 'Good'], ['Operations', 'Good'], ['Stock', 'Damaged'], ['Stock', 'Good']] as [$account, $status]) {
                [$payload, $errors] = $classifier->normalize($module, [
                    'unit' => $unit, 'brand' => 'Example', 'model' => 'X1', 'account' => $account,
                    'status' => $status, 'date_purchased' => '2025-02-01', 'condition' => 'Second Hand',
                ]);
                $this->assertSame([], $errors);
                $result = $service->import($model, [[...$payload, 'import_hold' => false]], $site->id);
                $this->assertSame(1, $result['imported'], json_encode($result['skipped']));
                $asset = $model::latest('id')->firstOrFail();
                $uuids[] = $asset->uuid;
                $this->assertTrue(\Illuminate\Support\Str::isUuid($asset->uuid));
                $this->assertSame($account, $asset->account);
                $this->assertNull($asset->asset_tag);
                $this->assertNull($asset->serial_number);
                $this->assertEquals($payload['import_source'], json_decode($asset->import_source, true));
                $held = $account !== 'Stock' || $status === 'Damaged';
                $this->assertSame($held, AssetUsageGuard::hasNonIssuableStatus($asset));
                if (isset(AssetItemRequest::ASSETS[$module])) {
                    $this->assertSame(! $held, AssetItemRequest::availableAssets($module)->whereKey($asset->id)->exists());
                }
            }
        }
        $this->assertCount(24, array_unique($uuids));
        $this->assertDatabaseCount('asset_liability_forms', 0);
        $this->assertDatabaseCount('asset_item_requests', 0);
    }

    public function test_cleared_account_holds_follow_current_availability_across_all_categories(): void
    {
        $classifier = app(AssetImportClassifier::class);
        $service = app(AssetImportService::class);
        foreach (['Tablet', 'PC', 'Monitor', 'UPS', 'Laptop', 'Headset'] as $unit) {
            $module = $classifier->route(['unit' => $unit]);
            $model = \App\Services\AssetInventorySearch::modelForCategory($module);
            $row = ['unit' => $unit, 'status' => 'Good', 'model' => 'Example', 'remarks' => 'Admin', 'availability' => 'Assigned'];
            [$payload] = $classifier->normalize($module, $row);
            $this->assertSame(1, $service->import($model, [$payload])['imported']);
            $asset = $model::sole();
            $this->assertTrue(AssetUsageGuard::hasNonIssuableStatus($asset));
            $asset->update(['account' => null]);
            if (in_array($module, ['devices', 'monitors'], true)) {
                $this->assertTrue(AssetUsageGuard::hasNonIssuableStatus($asset));
                $asset->update(['availability' => 'Available']);
            }
            $this->assertFalse(AssetUsageGuard::hasNonIssuableStatus($asset), $module);
            $this->assertNull(app(AssetUsageGuard::class)->protectionState($asset)['message']);
            if (isset(AssetItemRequest::ASSETS[$module])) {
                $this->assertTrue(AssetItemRequest::availableAssets($module)->whereKey($asset->id)->exists());
            }
            $this->assertSame('Admin', json_decode($asset->fresh()->import_source, true)['account']);
            [$unassigned] = $classifier->normalize($module, [...$row, 'remarks' => '', 'availability' => null]);
            $this->assertFalse(app(\App\Services\AssetImportRowValidator::class)->inspect($model, $unassigned, 2)['hold']);
        }
    }

    public function test_import_never_reuses_identifiers_from_deleted_inventory(): void
    {
        $service = app(AssetImportService::class);
        $row = ['asset_tag' => 'OLD', 'serial_number' => 'SERIAL', 'name' => 'PC', 'system_type' => 'Desktop',
            'status' => 'Available', 'account' => 'N/A'];
        $service->import(AssetSystemUnit::class, [$row]);
        $unit = AssetSystemUnit::sole();
        $this->assertSame(['Duplicate asset tag in registered inventory.'], $service->existingDuplicates(AssetSystemUnit::class, [$row]));
        $unit->delete();
        $this->assertSame(['Duplicate asset tag in archived inventory.'], $service->existingDuplicates(AssetSystemUnit::class, [$row]));
        $result = $service->import(AssetSystemUnit::class, [
            [...$row, 'serial_number' => null], [...$row, 'asset_tag' => null],
        ]);
        $this->assertSame(['Duplicate asset tag', 'Duplicate serial number'], array_column($result['skipped'], 'reason'));
        $this->assertSame($unit->uuid, AssetSystemUnit::onlyTrashed()->sole()->uuid);
        $this->assertDatabaseCount('asset_system_units', 1);
    }

    public function test_unknown_status_and_invalid_source_row_are_reported_without_importing(): void
    {
        $result = app(AssetImportService::class)->import(AssetMonitor::class, [[
            'asset_tag' => 'BAD-MONITOR',
            'brand' => 'Example',
            'status' => 'Unknown state',
            'availability' => 'Available',
            'account' => 'Stock',
            'sourceRow' => 1,
            'uuid' => 'ignored',
        ]]);

        $this->assertSame(0, $result['imported']);
        $this->assertSame('invalid', $result['rows'][0]['result']);
        $this->assertSame(2, $result['rows'][0]['sourceRow']);
        $this->assertStringContainsString('status', strtolower($result['rows'][0]['reason']));
        $this->assertStringContainsString('Excel row number', $result['rows'][0]['reason']);
        $this->assertSame(0, AssetMonitor::count());
    }

    public function test_serial_only_rows_pass_import_validation_without_trusting_uuid_or_site_fields(): void
    {
        $checked = app(\App\Services\AssetImportRowValidator::class)->inspect(AssetPeripheral::class, [
            'asset_tag' => '',
            'serial_number' => 'SERIAL-ONLY',
            'peripheral_type' => 'Mouse',
            'quantity' => 1,
            'status' => 'Active',
            'account' => 'Stock',
            'uuid' => 'untrusted',
            'site_id' => 99999,
            'location_id' => 99999,
            'sourceRow' => 14,
        ], 2);

        $this->assertSame([], $checked['errors']);
        $this->assertNull($checked['attributes']['asset_tag']);
        $this->assertSame('SERIAL-ONLY', $checked['attributes']['serial_number']);
        $this->assertArrayNotHasKey('uuid', $checked['attributes']);
        $this->assertArrayNotHasKey('site_id', $checked['attributes']);
        $this->assertSame(14, $checked['sourceRow']);
    }

    public function test_asset_uuids_are_backend_generated_and_immutable_for_all_categories(): void
    {
        $assets = [
            [AssetDevice::class, [
                'asset_tag' => 'UUID-DEVICE',
                'device_type' => 'Laptop',
                'brand' => 'Example',
                'status' => 'Working',
                'availability' => 'Available',
            ]],
            [AssetMonitor::class, [
                'asset_tag' => 'UUID-MONITOR',
                'brand' => 'Example',
                'status' => 'Available',
                'availability' => 'Available',
            ]],
            [AssetPart::class, [
                'asset_tag' => 'UUID-PART',
                'name' => 'Adapter',
                'part_type' => 'Adapter',
                'status' => 'Working',
            ]],
            [AssetPeripheral::class, [
                'asset_tag' => 'UUID-PERIPHERAL',
                'peripheral_type' => 'Mouse',
                'status' => 'Active',
            ]],
            [AssetOtherAsset::class, [
                'asset_tag' => 'UUID-OTHER',
                'name' => 'UPS',
                'category' => 'Equipment',
                'status' => 'Available',
            ]],
            [AssetSystemUnit::class, [
                'asset_tag' => 'UUID-SYSTEM',
                'name' => 'Desktop',
                'system_type' => 'Desktop',
                'cpu' => 'Example CPU',
                'ram' => '8 GB',
                'storage' => '256 GB',
                'os' => 'Example OS',
                'status' => 'Available',
                'location' => 'Import Location',
            ]],
        ];

        foreach ($assets as [$modelClass, $attributes]) {
            $this->assertFalse((new $modelClass)->isFillable('uuid'), $modelClass);

            $asset = $modelClass::create([
                ...$attributes,
                'uuid' => 'client-supplied-uuid',
            ]);
            $uuid = (string) $asset->uuid;

            $this->assertNotSame('client-supplied-uuid', $uuid, $modelClass);
            $this->assertNotSame('', $uuid, $modelClass);

            $asset->update([
                'asset_tag' => $attributes['asset_tag'].'-UPDATED',
                'uuid' => 'client-update-uuid',
            ]);
            $this->assertSame($uuid, (string) $asset->fresh()->uuid, $modelClass);

            $asset->uuid = 'direct-update-uuid';
            $asset->save();
            $this->assertSame($uuid, (string) $asset->fresh()->uuid, $modelClass);
        }
    }

    private function site(): Site
    {
        $location = Location::create(['name' => 'Import Location']);

        return Site::create(['name' => 'Import Site', 'location_id' => $location->id, 'status' => 'Active']);
    }
}
