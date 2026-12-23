<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureAccountEmployeeComplete;
use App\Http\Middleware\HandleInertiaRequests;
use App\Jobs\SendAssetItemRequestEmail;
use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetReturn;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\User;
use App\Services\AssetItemRequestService;
use App\Services\AssetImportAiAdvisor;
use App\Services\AssetImportService;
use App\Services\AssetUsageGuard;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class AssetItemRequestTest extends TestCase
{
    private const API = '/api/asset_inventory/item_requests';

    private const LIABILITY_API = '/api/asset_inventory/liability_forms';

    private const SEARCH_API = '/api/asset_inventory/inventory-search';

    private const RETURN_API = '/api/asset_inventory/device_returns';

    private const IMPORT_API = '/api/asset_inventory/import';

    private const PERIPHERAL_API = '/api/asset_inventory/peripherals';

    private const SIGNATURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZsAAAAASUVORK5CYII=';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'item_request_testing',
            'database.connections.item_request_testing' => [
                'driver' => 'sqlite', 'database' => ':memory:', 'foreign_key_constraints' => true,
            ],
            'mail.default' => 'array',
            'mail.from.address' => 'inventory@example.test',
        ]);
        foreach (array_keys(config('item_request.steps')) as $step) {
            config(['item_request.steps.'.$step.'.email' => 'reviewer@example.test']);
        }
        Queue::fake();

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->unsignedTinyInteger('role');
            $table->timestamps();
        });
        Schema::create('e_r_leaders', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
        });
        Schema::create('sites', fn (Blueprint $table) => $table->id());
        foreach (['locations', 'accounts'] as $tableName) {
            Schema::create($tableName, function (Blueprint $table) {
                $table->id();
                $table->string('name')->nullable();
            });
        }
        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->string('name');
        });
        foreach (glob(database_path('migrations'.DIRECTORY_SEPARATOR.'2026_11_10_*_create_asset_*_table.php')) as $path) {
            (require $path)->up();
        }
        (require database_path('migrations/2026_11_23_100000_create_asset_system_units_table.php'))->up();
        (require database_path('migrations/2026_11_24_000000_add_import_fields_to_asset_system_units.php'))->up();
        (require database_path('migrations/2026_12_22_190000_add_price_to_asset_system_units.php'))->up();
        (require database_path('migrations/2026_02_24_104636_create_account_employees_table.php'))->up();
        (require database_path('migrations/2026_11_21_000000_create_asset_item_requests_tables.php'))->up();
        (require database_path('migrations/2026_11_21_000001_create_asset_liability_forms_table.php'))->up();
        (require database_path('migrations/2026_11_21_000002_add_paper_record_to_asset_liability_forms.php'))->up();
        (require database_path('migrations/2026_11_23_000000_add_assigned_user_to_asset_request_steps.php'))->up();
        (require database_path('migrations/2026_12_02_000000_add_on_behalf_to_asset_liability_forms.php'))->up();
        (require database_path('migrations/2026_12_10_000000_create_asset_liability_form_assets_table.php'))->up();
        (require database_path('migrations/2026_12_11_000001_add_backfilled_to_asset_liability_form_assets.php'))->up();
        (require database_path('migrations/2026_12_11_000002_create_asset_returns_table.php'))->up();
        (require database_path('migrations/2026_12_15_000001_make_asset_tags_nullable.php'))->up();
        (require database_path('migrations/2026_12_22_201500_add_historical_inventory_fields.php'))->up();
    }

    public function test_item_request_ids_continue_the_monthly_sequence_across_both_prefixes(): void
    {
        $this->travelTo(now()->setDate(2026, 12, 2));
        $this->actingAs($this->user('creator'), 'sanctum');
        $employee = $this->employee();
        $first = $this->postJson(self::API, $this->values($employee, $this->asset()))
            ->assertCreated()->assertJsonPath('data.id', 'ITM-REQ-202612-0001')->json('data.uuid');
        AssetItemRequest::where('uuid', $first)->update(['item_request_id' => 'IR-202612-0006']);
        $this->postJson(self::API, $this->values($employee, $this->asset('LT-002')))
            ->assertCreated()->assertJsonPath('data.id', 'ITM-REQ-202612-0007');
        AssetItemRequest::where('uuid', $first)->update(['item_request_id' => 'IR-202612-9999']);
        $this->postJson(self::API, $this->values($employee, $this->asset('LT-003')))
            ->assertCreated()->assertJsonPath('data.id', 'ITM-REQ-202612-10000');

        $this->travelTo(now()->addMonth());
        $this->postJson(self::API, $this->values($employee, $this->asset('LT-004')))
            ->assertCreated()->assertJsonPath('data.id', 'ITM-REQ-202701-0001');
    }

    public function test_return_and_reassign_is_not_a_new_item_request_type_and_existing_records_remain_visible(): void
    {
        $this->actingAs($this->user('creator'), 'sanctum');
        $employee = $this->employee();
        $asset = $this->asset();
        $values = $this->values($employee, $asset);

        $this->postJson(self::API, [...$values, 'requestType' => 'Return & Reassign'])
            ->assertUnprocessable()->assertJsonValidationErrors('requestType');

        $uuid = $this->postJson(self::API, $values)->assertCreated()->json('data.uuid');
        AssetItemRequest::where('uuid', $uuid)->update(['request_type' => 'Return & Reassign']);

        $this->getJson(self::API)->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.requestType', 'Return & Reassign');
    }

    public function test_temporary_loan_requires_both_dates(): void
    {
        $this->actingAs($this->user('creator'), 'sanctum');
        $employee = $this->employee();
        $asset = $this->asset();
        $values = [...$this->values($employee, $asset), 'requestType' => 'Temporary Loan'];

        $this->postJson(self::API, $values)
            ->assertUnprocessable()->assertJsonValidationErrors(['fromDate', 'untilDate']);

        $this->postJson(self::API, [
            ...$values,
            'fromDate' => now()->addDay()->toDateString(),
            'untilDate' => now()->addDays(2)->toDateString(),
        ])->assertCreated();
    }

    public function test_new_assignment_and_replacement_can_omit_dates(): void
    {
        $this->actingAs($this->user('creator'), 'sanctum');
        $employee = $this->employee();

        foreach (['New Assignment', 'Replacement'] as $index => $requestType) {
            $values = [...$this->values($employee, $this->asset('LT-OPTIONAL-'.$index)), 'requestType' => $requestType];

            $this->postJson(self::API, $values)->assertCreated();
        }
    }

    public function test_item_request_id_migration_preserves_linked_records_and_is_reversible(): void
    {
        $uuid = $this->approveItem($this->user('reviewer'), $this->values($this->employee(), $this->asset()));
        $request = AssetItemRequest::where('uuid', $uuid)->firstOrFail();
        $request->update(['item_request_id' => 'IR-202612-0006']);
        $historical = $request->replicate()->fill([
            'uuid' => (string) Str::uuid(), 'item_request_id' => 'IR-202611-0009', 'reservation_active' => null,
        ]);
        $historical->save();
        $custom = $request->replicate()->fill([
            'uuid' => (string) Str::uuid(), 'item_request_id' => 'IR-custom', 'reservation_active' => null,
        ]);
        $custom->save();
        $original = $request->refresh()->getRawOriginal();
        $steps = $request->steps()->get()->toArray();
        $form = $request->liabilityForm()->firstOrFail()->getRawOriginal();
        $migration = require database_path('migrations/2026_12_02_000001_reprefix_asset_item_request_ids.php');

        $migration->up();
        $migration->up();
        $this->assertSame([...$original, 'item_request_id' => 'ITM-REQ-202612-0006'], $request->refresh()->getRawOriginal());
        $this->assertSame('ITM-REQ-202611-0009', $historical->refresh()->item_request_id);
        $this->assertSame('IR-custom', $custom->refresh()->item_request_id);
        $this->assertSame($steps, $request->steps()->get()->toArray());
        $this->assertSame($form, $request->liabilityForm()->firstOrFail()->getRawOriginal());

        $migration->down();
        $this->assertSame($original, $request->refresh()->getRawOriginal());
        $this->assertSame('IR-202611-0009', $historical->refresh()->item_request_id);
        $migration->up();
        $this->assertSame('ITM-REQ-202612-0006', $request->refresh()->item_request_id);
    }

    public function test_item_request_id_migration_rejects_collisions_before_changing_any_ids(): void
    {
        $this->actingAs($this->user('creator'), 'sanctum');
        $this->postJson(self::API, $this->values($this->employee(), $this->asset()))->assertCreated();
        $request = AssetItemRequest::sole();
        $request->update(['item_request_id' => 'IR-202612-0005']);
        foreach (['IR-202612-0006', 'ITM-REQ-202612-0006'] as $id) {
            $request->replicate()->fill([
                'uuid' => (string) Str::uuid(), 'item_request_id' => $id, 'reservation_active' => null,
            ])->save();
        }
        $original = AssetItemRequest::orderBy('id')->pluck('item_request_id')->all();
        $migration = require database_path('migrations/2026_12_02_000001_reprefix_asset_item_request_ids.php');

        try {
            $migration->up();
            $this->fail('Expected conflicting request IDs to block the migration.');
        } catch (\RuntimeException $exception) {
            $this->assertStringContainsString('target ITM-REQ-202612-0006 already exists', $exception->getMessage());
        }
        $this->assertSame($original, AssetItemRequest::orderBy('id')->pluck('item_request_id')->all());
    }

    public function test_inventory_search_paginates_saved_assets_across_categories(): void
    {
        $this->actingAs($this->user('inventory-admin'), 'sanctum');
        $this->asset()->update(['brand' => 'Omni Devices', 'device_type' => 'Desktop']);
        AssetMonitor::create(['asset_tag' => 'MON-01', 'serial_number' => 'OmniSerial', 'brand' => 'Display Co', 'status' => 'Available', 'availability' => 'Available']);
        AssetPeripheral::create(['asset_tag' => 'PER-01', 'peripheral_type' => 'Headset', 'model' => 'Omni USB', 'status' => 'Active', 'quantity' => 0]);
        AssetPart::create(['asset_tag' => 'PART-01', 'part_type' => 'Adapter', 'name' => 'Omni% Adapter', 'status' => 'Working', 'quantity' => 4]);
        AssetOtherAsset::create(['asset_tag' => 'OMNI-01', 'category' => 'Furniture', 'name' => 'Chair', 'status' => 'Assigned', 'assigned_to' => 'Test Employee']);
        AssetOtherAsset::create(['asset_tag' => 'OMNI-02', 'category' => 'Furniture', 'name' => 'Deleted Chair', 'status' => 'Retired'])->delete();

        $categories = [];
        for ($page = 1; $page <= 3; $page++) {
            $response = $this->getJson(self::SEARCH_API.'?search=omni&per_page=2&page='.$page)
                ->assertOk()->assertJsonPath('meta.total', 5)->assertJsonPath('meta.last_page', 3)
                ->assertJsonPath('meta.current_page', $page)->assertJsonCount($page === 3 ? 1 : 2, 'data');
            $categories = array_merge($categories, array_column($response->json('data'), 'category'));
        }
        $this->assertEqualsCanonicalizing(['devices', 'monitors', 'peripherals', 'parts', 'other_assets'], $categories);

        $this->getJson(self::SEARCH_API.'?search=OmniSerial&category=monitors&availability=Available')
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.assetTag', 'MON-01');
        $this->getJson(self::SEARCH_API.'?search=omni%25')
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.quantity', 4);
        $this->getJson(self::SEARCH_API.'?category=peripherals&status=Active')
            ->assertOk()->assertJsonPath('data.0.quantity', 0)->assertJsonPath('data.0.availability', null);
        $this->getJson(self::SEARCH_API.'?category=devices&device_type=Desktop')
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.deviceType', 'Desktop');
        $this->getJson(self::SEARCH_API.'?search=missing')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_inventory_search_requires_admin_access_and_bounds_the_request(): void
    {
        $this->getJson(self::SEARCH_API)->assertUnauthorized();
        $this->actingAs($this->employee(), 'sanctum')->getJson(self::SEARCH_API)->assertForbidden();
        $this->actingAs($this->user('inventory-admin'), 'sanctum')
            ->getJson(self::SEARCH_API.'?category=system_unit&per_page=101&page=0&search='.str_repeat('a', 151))
            ->assertUnprocessable()->assertJsonValidationErrors(['category', 'per_page', 'page', 'search']);
    }

    public function test_monitor_cards_count_all_matching_pages_and_refresh_after_changes(): void
    {
        $this->actingAs($this->user('inventory-admin'), 'sanctum');
        $url = '/api/asset_inventory/monitors';
        $base = ['brand' => 'Example', 'status' => 'Available', 'availability' => 'Available'];
        foreach ([
            ['screen_size' => '21.5 inches'],
            ['screen_size' => '22"', 'availability' => 'Unavailable'],
            ['screen_size' => '24"', 'availability' => 'Assigned'],
            ['status' => 'Deployed'],
            ['status' => 'For Repair', 'availability' => 'Unavailable'],
            ['status' => 'Out of Service', 'screen_size' => 'Unknown'],
        ] as $index => $attributes) {
            AssetMonitor::create([...$base, ...$attributes, 'asset_tag' => "MON-$index"]);
        }

        $this->getJson($url.'?page=2&per_page=2')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('stats.total', 6)->assertJsonPath('stats.deployed', 2)
            ->assertJsonPath('stats.available', 1)->assertJsonPath('stats.unavailable', 1)
            ->assertJsonPath('stats.out', 2)->assertJsonPath('stats.small', 1)->assertJsonPath('stats.large', 1);

        AssetMonitor::where('asset_tag', 'MON-0')->update(['availability' => 'Assigned']);
        AssetMonitor::where('asset_tag', 'MON-2')->delete();
        $this->getJson($url.'?availability=Assigned')->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('stats.total', 1)->assertJsonPath('stats.deployed', 1)->assertJsonPath('stats.available', 0);
    }

    public function test_part_cards_use_all_matching_stock_levels_not_page_length(): void
    {
        $this->actingAs($this->user('inventory-admin'), 'sanctum');
        foreach ([0, 1, 2, 3] as $quantity) {
            AssetPart::create([
                'name' => 'Cable', 'part_type' => 'Cable', 'status' => 'Working',
                'asset_tag' => "PART-$quantity", 'quantity' => $quantity, 'low_stock_threshold' => 2,
            ]);
        }
        $this->getJson('/api/asset_inventory/parts?per_page=1')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('stats.total', 4)->assertJsonPath('stats.in_stock', 2)
            ->assertJsonPath('stats.low', 1)->assertJsonPath('stats.out', 1);
    }

    public function test_peripheral_list_returns_live_stats_for_the_filtered_result_set(): void
    {
        $this->actingAs($this->user('inventory-admin'), 'sanctum');
        AssetPeripheral::create([
            'asset_tag' => 'PER-S-01', 'peripheral_type' => 'Headset', 'brand' => 'Jabra',
            'status' => 'Active', 'quantity' => 5, 'low_stock_threshold' => 2,
        ]);
        AssetPeripheral::create([
            'asset_tag' => 'PER-S-02', 'peripheral_type' => 'Headset', 'brand' => 'Jabra',
            'status' => 'Active', 'quantity' => 1, 'low_stock_threshold' => 2,
        ]);
        AssetPeripheral::create([
            'asset_tag' => 'PER-S-03', 'peripheral_type' => 'Headset', 'brand' => 'Jabra',
            'status' => 'Active', 'quantity' => 0, 'low_stock_threshold' => 1,
        ]);
        AssetPeripheral::create([
            'asset_tag' => 'PER-INACTIVE', 'peripheral_type' => 'Headset', 'brand' => 'Jabra',
            'status' => 'Inactive', 'quantity' => 9, 'low_stock_threshold' => 1,
        ]);

        $this->getJson(self::PERIPHERAL_API.'?status=Active&search=PER-S')
            ->assertOk()
            ->assertJsonPath('stats.total', 3)
            ->assertJsonPath('stats.in_stock', 1)
            ->assertJsonPath('stats.low', 1)
            ->assertJsonPath('stats.out', 1);
    }

    public function test_import_analyze_routes_peripherals_from_item_column_aliases(): void
    {
        $this->actingAs($this->user('inventory-admin'), 'sanctum');

        $response = $this->postJson(self::IMPORT_API.'/analyze', [
            'rows' => [
                ['item' => 'Web Cam', 'asset_tag' => 'PER-WEBCAM-01', 'brand' => 'Logitech', 'status' => 'Working'],
                ['item' => 'Head Set', 'asset_tag' => 'PER-HEADSET-01', 'brand' => 'Jabra', 'status' => 'Working'],
            ],
        ])->assertOk();

        $response->assertJsonPath('grouped.peripherals', 2)
            ->assertJsonPath('rows.0.module', 'peripherals')
            ->assertJsonPath('rows.0.status', 'ready')
            ->assertJsonPath('rows.0.payload.peripheral_type', 'Web Cam')
            ->assertJsonPath('rows.1.module', 'peripherals')
            ->assertJsonPath('rows.1.status', 'ready')
            ->assertJsonPath('rows.1.payload.peripheral_type', 'Headset');
    }

    public function test_import_analyze_runs_ai_advisory_for_ambiguous_but_routable_rows(): void
    {
        $this->actingAs($this->user('inventory-admin'), 'sanctum');
        $this->app->instance(AssetImportAiAdvisor::class, new class extends AssetImportAiAdvisor {
            public function enabled(): bool
            {
                return true;
            }

            public function advise(array $candidateRows): array
            {
                return [
                    0 => [
                        'module' => 'peripherals',
                        'warning' => 'AI review: verify this webcam is marked Assigned with the right account.',
                    ],
                ];
            }
        });

        $response = $this->postJson(self::IMPORT_API.'/analyze', [
            'rows' => [
                [
                    'item' => 'Web Cam',
                    'asset_tag' => 'PER-WEBCAM-02',
                    'brand' => 'Logitech',
                    'status' => 'Assigned',
                    'account' => 'Stock',
                ],
            ],
        ])->assertOk();

        $response->assertJsonPath('rows.0.module', 'peripherals')
            ->assertJsonPath('rows.0.status', 'ready')
            ->assertJsonPath('rows.0.ai', true)
            ->assertJsonPath('rows.0.payload.peripheral_type', 'Web Cam')
            ->assertJsonPath('ai_used', true);
        $this->assertStringContainsString('AI review', $response->json('rows.0.warnings.0'));
    }

    public function test_import_allows_missing_asset_tag_when_serial_number_exists(): void
    {
        $this->actingAs($this->user('inventory-admin'), 'sanctum');

        $analyze = $this->postJson(self::IMPORT_API.'/analyze', [
            'rows' => [[
                'item' => 'Headset',
                'asset_tag' => '',
                'sn' => 'J4EH97',
                'brand' => 'Plantronics',
                'status' => 'Working',
            ]],
        ])->assertOk();

        $analyze->assertJsonPath('rows.0.module', 'peripherals')
            ->assertJsonPath('rows.0.status', 'ready')
            ->assertJsonPath('rows.0.payload.asset_tag', '')
            ->assertJsonPath('rows.0.payload.serial_number', 'J4EH97');

        $service = app(AssetImportService::class);
        $result = $service->import(AssetPeripheral::class, [$analyze->json('rows.0.payload')], null);
        $this->assertSame(1, $result['imported']);

        $this->assertDatabaseHas('asset_peripherals', [
            'asset_tag' => null,
            'serial_number' => 'J4EH97',
            'peripheral_type' => 'Headset',
        ]);

        $result = $service->import(AssetPeripheral::class, [[
            'asset_tag' => '', 'serial_number' => null, 'peripheral_type' => 'Headset',
            'quantity' => 1, 'status' => 'Active',
        ]], null);
        $this->assertSame(1, $result['imported']);
        $this->assertSame(2, AssetPeripheral::distinct()->count('uuid'));
    }

    public function test_ordered_approvals_send_notices_after_response_without_a_worker(): void
    {
        $creator = $this->user('creator');
        DB::table('account_employees')->updateOrInsert(['user_id' => $creator->id], ['eogs_email' => 'creator.eogs@example.test']);
        $reviewer = $this->user('reviewer');
        DB::table('account_employees')->updateOrInsert(['user_id' => $reviewer->id], ['eogs_email' => 'reviewer.eogs@example.test']);
        $second = $this->user('item-step-two');
        DB::table('account_employees')->updateOrInsert(['user_id' => $second->id], ['eogs_email' => 'item-step-two.eogs@example.test']);
        $third = $this->user('item-step-three');
        DB::table('account_employees')->updateOrInsert(['user_id' => $third->id], ['eogs_email' => 'item-step-three.eogs@example.test']);
        $employee = $this->employee();
        $asset = $this->asset();
        $asset->update(['brand' => 'Dell <script>alert(1)</script>']);
        $this->actingAs($creator, 'sanctum');
        $created = $this->postJson(self::API, $this->values($employee, $asset))->assertCreated()
            ->assertJsonPath('data.assigneeId', 'EMP-100')
            ->assertJsonPath('data.assigneeEmail', $employee->email)
            ->assertJsonPath('data.department', 'Operations')
            ->assertJsonPath('data.requesterEmail', $creator->email)
            ->assertJsonPath('data.canAct', false)
            ->assertJsonCount(3, 'data.approvals')->json('data');
        $url = self::API.'/'.$created['uuid'];
        $this->postJson($url.'/approve', ['step' => 'department_head'])->assertForbidden();

        Queue::assertNothingPushed();
        $firstNotice = new SendAssetItemRequestEmail($created['uuid'], AssetItemRequest::PENDING, 'department_head');
        $transport = Mail::mailer()->getSymfonyTransport();
        $sent = $transport->messages()->first()->getOriginalMessage();
        $this->assertSame('reviewer.eogs@example.test', $sent->getTo()[0]->getAddress());
        $itemUrl = route('asset-item-requests.page.show', ['id' => $created['uuid']]);
        $this->assertStringContainsString($itemUrl, $sent->getHtmlBody());
        $this->assertStringContainsString($itemUrl, $sent->getTextBody());
        $this->assertStringContainsString('ACTION REQUIRED', $sent->getHtmlBody());
        $this->assertStringContainsString('Request Summary', $sent->getHtmlBody());
        $this->assertStringContainsString($creator->name, $sent->getHtmlBody());
        $this->assertStringContainsString($asset->asset_tag, $sent->getHtmlBody());
        $this->assertStringContainsString('Dell &lt;script&gt;alert(1)&lt;/script&gt; Latitude', $sent->getHtmlBody());
        $this->assertStringContainsString('Normal', $sent->getHtmlBody());

        // The second approver cannot act until the first approver has approved.
        $this->actingAs($second, 'sanctum');
        $this->postJson($url.'/approve', ['step' => 'asset_custodian'])->assertConflict();
        $this->postJson($url.'/approve', ['step' => 'department_head'])->assertForbidden();
        $this->assertSame(3, DB::table('asset_item_request_steps')->where('status', 'pending')->count());

        $this->actingAs($reviewer, 'sanctum');
        $this->getJson($url)->assertOk()->assertJsonPath('data.canAct', true);
        $this->postJson($url.'/approve', ['step' => 'general_manager'])->assertForbidden();
        $this->postJson($url.'/approve', ['step' => 'department_head'])->assertOk()
            ->assertJsonPath('data.status', 'In Progress');
        $firstNotice->handle();
        $this->assertCount(2, $transport->messages());
        $this->assertSame('item-step-two.eogs@example.test', $transport->messages()->last()->getOriginalMessage()->getTo()[0]->getAddress());
        $this->postJson($url.'/approve', ['step' => 'department_head'])->assertConflict();
        // The first approver cannot decide the next approver's step.
        $this->postJson($url.'/approve', ['step' => 'asset_custodian'])->assertForbidden();
        $this->actingAs($second, 'sanctum');
        $this->postJson($url.'/approve', ['step' => 'asset_custodian'])->assertOk()
            ->assertJsonPath('data.approvals.1.status', 'approved');
        $this->assertSame('item-step-three.eogs@example.test', $transport->messages()->last()->getOriginalMessage()->getTo()[0]->getAddress());
        $this->actingAs($third, 'sanctum');
        $this->postJson($url.'/approve', ['step' => 'general_manager'])->assertOk()
            ->assertJsonPath('data.status', 'Approved')->assertJsonPath('data.canAct', false);
        $this->postJson($url.'/approve', ['step' => 'general_manager'])->assertConflict();

        Queue::assertNothingPushed();
        $outcome = $transport->messages()->last()->getOriginalMessage();
        $this->assertSame('creator.eogs@example.test', $outcome->getTo()[0]->getAddress());
        $this->assertStringContainsString('completed all approval steps', $outcome->getTextBody());
        $this->assertStringContainsString('REQUEST UPDATE', $outcome->getHtmlBody());
        $this->assertStringNotContainsString('ACTION REQUIRED', $outcome->getHtmlBody());
        $this->assertStringContainsString($itemUrl, $outcome->getHtmlBody());
        $this->getJson(self::API.'?status=Approved&search=EMP-100')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.uuid', $created['uuid']);
        $this->postJson(self::API, $this->values($employee, $asset))->assertUnprocessable()
            ->assertJsonValidationErrors('assetUuid');
    }

    public function test_selected_item_approvers_must_be_admins_but_do_not_need_verified_emails_or_eogs_addresses(): void
    {
        $employee = $this->employee();
        $asset = $this->asset();
        $employeeRole = $this->user('item-employee', User::ROLE_EMPLOYEE);
        $unverified = $this->user('item-unverified');
        $unverified->forceFill(['email_verified_at' => null])->save();
        $missingEogs = $this->user('item-missing-eogs');

        $this->actingAs($this->user('item-owner'), 'sanctum');
        $values = [...$this->values($employee, $asset), 'approverIds' => [$unverified->id, $missingEogs->id, $missingEogs->id]];
        $uuid = $this->postJson(self::API, $values)->assertCreated()->json('data.uuid');

        $this->actingAs($unverified, 'sanctum');
        $this->postJson(self::API.'/'.$uuid.'/approve', ['step' => 'department_head'])->assertOk();

        $this->actingAs($this->user('item-owner'), 'sanctum');
        $this->postJson(self::API, [...$this->values($employee, $this->asset('LT-002')), 'approverIds' => [
            $unverified->id, $employeeRole->id, $missingEogs->id,
        ]])->assertUnprocessable()->assertJsonValidationErrors('approverIds');
    }

    public function test_approver_lookups_return_all_admins_and_search_by_name_or_eogs_email(): void
    {
        $unverifiedAdmin = $this->user('tawasil-lookup');
        $unverifiedAdmin->forceFill(['name' => 'Maria Lourdes Guadalupe Tawasil', 'email_verified_at' => null])->save();
        DB::table('account_employees')->insert([
            'user_id' => $unverifiedAdmin->id,
            'eogs_email' => 'maria.tawasil@example.test',
        ]);
        $adminWithoutEogs = $this->user('admin-without-eogs');
        $employee = $this->user('lookup-employee', User::ROLE_EMPLOYEE);
        $this->actingAs($this->user('item-lookup-owner'), 'sanctum');

        $this->getJson(self::API.'/lookups')->assertOk()
            ->assertJsonFragment(['id' => $unverifiedAdmin->id, 'name' => 'Maria Lourdes Guadalupe Tawasil'])
            ->assertJsonFragment(['id' => $adminWithoutEogs->id, 'name' => 'Admin-without-eogs'])
            ->assertJsonMissing(['id' => $employee->id, 'name' => 'Lookup-employee']);
        $this->getJson(self::API.'/lookups?approverSearch=Tawasil')->assertOk()
            ->assertJsonCount(1, 'data.approvers')
            ->assertJsonPath('data.approvers.0.id', $unverifiedAdmin->id)
            ->assertJsonPath('data.approvers.0.name', 'Maria Lourdes Guadalupe Tawasil');
        $this->getJson(self::API.'/lookups?approverSearch=maria.tawasil')->assertOk()
            ->assertJsonCount(1, 'data.approvers')
            ->assertJsonPath('data.approvers.0.id', $unverifiedAdmin->id);
    }

    public function test_the_same_item_approver_can_hold_every_step_and_must_still_approve_in_order(): void
    {
        $approver = $this->user('reviewer');
        $values = $this->values($this->employee(), $this->asset());
        $values['approverIds'] = [$approver->id, $approver->id, $approver->id];
        $this->actingAs($this->user('item-owner'), 'sanctum');
        $url = self::API.'/'.$this->postJson(self::API, $values)->assertCreated()->json('data.uuid');
        $this->assertSame(3, DB::table('asset_item_request_steps')->where('assigned_user_id', $approver->id)->count());

        $this->actingAs($approver, 'sanctum');
        $this->postJson($url.'/approve', ['step' => 'general_manager'])->assertConflict();
        foreach (array_keys(config('item_request.steps')) as $step) {
            $this->postJson($url.'/approve', ['step' => $step])->assertOk();
        }
        $this->getJson($url)->assertOk()->assertJsonPath('data.status', 'Approved');
    }

    public function test_legacy_unassigned_item_steps_fall_back_to_env_authorization(): void
    {
        $legacyReviewer = $this->user('legacy-item-reviewer');
        config(['item_request.steps.department_head.email' => $legacyReviewer->email]);
        $employee = $this->employee();
        $asset = $this->asset();

        $this->actingAs($this->user('item-owner'), 'sanctum');
        $uuid = $this->postJson(self::API, $this->values($employee, $asset))->assertCreated()->json('data.uuid');
        $requestId = DB::table('asset_item_requests')->where('uuid', $uuid)->value('id');
        DB::table('asset_item_request_steps')
            ->where('item_request_id', $requestId)
            ->update(['assigned_user_id' => null]);

        $this->actingAs($legacyReviewer, 'sanctum');
        $this->postJson(self::API.'/'.$uuid.'/approve', ['step' => 'department_head'])->assertOk();
    }

    public function test_asset_lookup_explains_restrictions_without_allowing_requests_for_blocked_items(): void
    {
        $employee = $this->employee();
        $this->actingAs($this->user('reviewer'), 'sanctum');
        $unit = AssetSystemUnit::create(['name' => 'Boston', 'system_type' => 'Desktop', 'status' => 'Available']);
        $unit->forceFill(['import_hold' => true, 'account' => 'Operations'])->save();
        $part = AssetPart::create(['name' => 'Adapter', 'part_type' => 'Cable', 'brand' => 'Boston',
            'status' => 'Defective', 'quantity' => 1]);
        $this->getJson(self::API.'/lookups?assetSearch=bOsTo')->assertOk()
            ->assertJsonCount(2, 'data.assets')
            ->assertJsonFragment(['uuid' => $unit->uuid, 'status' => 'On hold', 'requestable' => false])
            ->assertJsonFragment(['uuid' => $part->uuid, 'status' => 'Defective', 'requestable' => false]);
        $this->getJson(self::API.'/lookups?assetSearch=Cable')->assertOk()->assertJsonPath('data.assets.0.uuid', $part->uuid);
        $this->postJson(self::API, [...$this->values($employee, $this->asset()), 'assetType' => 'parts', 'assetUuid' => $part->uuid])
            ->assertUnprocessable()->assertJsonValidationErrors('assetUuid');
        $unit->forceFill(['import_hold' => false, 'account' => null])->save();
        $this->getJson(self::API.'/lookups?assetSearch=Boston')->assertOk()
            ->assertJsonFragment(['status' => 'Paper form only', 'requestable' => false]);
        $this->getJson(self::API.'/lookups?assetSearch=NoSuchInventory')->assertOk()->assertJsonCount(0, 'data.assets');
        foreach (range(1, 20) as $index) {
            $this->asset('MATCH-'.$index, 'Assigned');
        }
        $available = $this->asset('MATCH-Z');
        $this->getJson(self::API.'/lookups?assetSearch=MATCH')->assertOk()
            ->assertJsonCount(20, 'data.assets')->assertJsonPath('data.assets.0.uuid', $available->uuid)
            ->assertJsonPath('data.assets.0.requestable', true);
    }

    public function test_reservation_releases_on_rejection_and_lookups_show_unavailable_rows(): void
    {
        $employee = $this->employee();
        $asset = $this->asset();
        $unavailable = $this->asset('LT-999', 'Assigned');
        $this->actingAs($this->user('reviewer'), 'sanctum');
        $this->getJson(self::API.'/lookups?assetSearch=LT&employeeSearch=EMP-100')->assertOk()
            ->assertJsonCount(2, 'data.assets')->assertJsonPath('data.assets.0.uuid', $asset->uuid)
            ->assertJsonPath('data.assets.0.requestable', true)
            ->assertJsonPath('data.assets.1.status', 'Already issued')
            ->assertJsonPath('data.assets.1.requestable', false)
            ->assertJsonPath('data.employees.0.id', $employee->id);
        $this->postJson(self::API, $this->values($employee, $unavailable))->assertUnprocessable()
            ->assertJsonValidationErrors('assetUuid');
        $uuid = $this->postJson(self::API, $this->values($employee, $asset))->assertCreated()->json('data.uuid');
        $this->getJson(self::API.'/lookups?assetSearch=LT')->assertOk()->assertJsonCount(2, 'data.assets')
            ->assertJsonFragment(['uuid' => $asset->uuid, 'status' => 'Reserved', 'requestable' => false]);
        $this->postJson(self::API.'/'.$uuid.'/reject', ['step' => 'department_head'])->assertUnprocessable()
            ->assertJsonValidationErrors('remarks');
        $this->postJson(self::API.'/'.$uuid.'/reject', ['step' => 'department_head', 'remarks' => 'Not required.'])
            ->assertOk()->assertJsonPath('data.status', 'Rejected');
        $this->assertDatabaseCount('asset_liability_forms', 0);
        $rejection = Mail::mailer()->getSymfonyTransport()->messages()->last()->getOriginalMessage();
        $this->assertSame('reviewer.eogs@example.test', $rejection->getTo()[0]->getAddress());
        $this->assertStringContainsString('was rejected', $rejection->getTextBody());
        $this->assertStringContainsString('REQUEST UPDATE', $rejection->getHtmlBody());
        $this->assertStringNotContainsString('ACTION REQUIRED', $rejection->getHtmlBody());
        $this->postJson(self::API, $this->values($employee, $asset))->assertCreated();
        Queue::assertNothingPushed();
    }

    public function test_database_rejects_competing_asset_reservations(): void
    {
        $this->actingAs($this->user('creator'), 'sanctum');
        $uuid = $this->postJson(self::API, $this->values($this->employee(), $this->asset()))
            ->assertCreated()->json('data.uuid');
        $request = AssetItemRequest::where('uuid', $uuid)->firstOrFail();
        $this->expectException(UniqueConstraintViolationException::class);
        $request->replicate()->fill(['uuid' => (string) Str::uuid(), 'item_request_id' => 'IR-other'])->save();
    }

    public function test_rolling_back_creation_discards_the_request_and_approval_email(): void
    {
        $admin = $this->user('creator');
        $values = $this->values($this->employee(), $this->asset());
        DB::beginTransaction();
        try {
            $request = app(AssetItemRequestService::class)->create($admin, $values);
            $this->assertCount(3, $request->steps);
            Queue::assertNothingPushed();
        } finally {
            DB::rollBack();
        }

        $this->assertDatabaseCount('asset_item_requests', 0);
        $this->assertDatabaseCount('asset_item_request_steps', 0);
        $this->app->terminate();
        $this->assertCount(0, Mail::mailer()->getSymfonyTransport()->messages());
        Queue::assertNothingPushed();
    }

    public function test_non_admins_cannot_access_api_or_approve_but_unverified_assigned_admins_can_decide(): void
    {
        $this->getJson(self::API)->assertUnauthorized();
        $employee = $this->employee();
        $asset = $this->asset();
        $this->actingAs($employee, 'sanctum');
        $this->getJson(self::API)->assertForbidden();
        $this->getJson(self::API.'/lookups')->assertForbidden();
        $this->postJson(self::API, $this->values($employee, $asset))->assertForbidden();

        $reviewer = $this->user('reviewer');
        $this->actingAs($reviewer, 'sanctum');
        $this->postJson(self::API, array_replace($this->values($employee, $asset), ['untilDate' => '2026-12-01']))
            ->assertUnprocessable()->assertJsonValidationErrors('fromDate');
        $uuid = $this->postJson(self::API, $this->values($employee, $asset))->assertCreated()->json('data.uuid');
        // Assigned administrators remain eligible even if their account is no longer verified.
        $reviewer->forceFill(['email_verified_at' => null])->save();
        $this->postJson(self::API.'/'.$uuid.'/approve', ['step' => 'department_head'])->assertOk();
        $this->actingAs($employee, 'sanctum');
        $this->getJson(self::API.'/'.$uuid)->assertForbidden();
        $this->postJson(self::API.'/'.$uuid.'/approve', ['step' => 'department_head'])->assertForbidden();
    }

    public function test_final_approval_creates_one_form_and_only_assignee_can_acknowledge_and_issue(): void
    {
        $employee = $this->employee();
        $reviewer = $this->user('reviewer');
        $asset = $this->asset();
        $request = $this->approveItem($reviewer, $this->values($employee, $asset));
        $this->postJson(self::API.'/'.$request.'/approve', ['step' => 'general_manager'])->assertConflict();
        $form = AssetLiabilityForm::sole();
        $url = self::LIABILITY_API.'/'.$form->uuid;
        $this->assertSame(AssetLiabilityForm::PENDING, $form->status);
        $this->assertSame('Available', $asset->refresh()->availability);
        $this->assertNull($asset->issued_to);
        $this->assertNull($asset->received_by);

        $messages = Mail::mailer()->getSymfonyTransport()->messages();
        $message = $messages->first(fn ($sent) => $sent->getOriginalMessage()->getTo()[0]->getAddress() === $employee->email)->getOriginalMessage();
        $this->assertSame($employee->email, $message->getTo()[0]->getAddress());
        $this->assertStringContainsString(route(AssetLiabilityForm::SIGNING_ROUTE, $form), $message->getHtmlBody());
        $this->assertStringContainsString('Review Asset Accountability Form', $message->getHtmlBody());
        $this->assertStringContainsString('sign in to your account', $message->getHtmlBody());
        $this->assertStringContainsString('LAF-'.now()->format('Y').'-0001', $message->getHtmlBody());
        $this->assertStringContainsString('LAF-'.now()->format('Y').'-0001', $message->getTextBody());
        $this->assertStringContainsString(route(AssetLiabilityForm::SIGNING_ROUTE, $form), $message->getTextBody());
        $this->assertNotNull($form->refresh()->email_sent_at);
        $count = $messages->count();
        $this->postJson($url.'/resend')->assertOk();
        $this->assertCount($count + 1, Mail::mailer()->getSymfonyTransport()->messages());
        Queue::assertNothingPushed();
        $payload = ['accepted' => true, 'templateVersion' => $form->template_version];
        $this->postJson($url.'/acknowledge', $payload)->assertForbidden();
        $this->actingAs($this->user('other-employee', User::ROLE_EMPLOYEE), 'sanctum');
        $this->getJson($url)->assertForbidden();
        $this->postJson($url.'/acknowledge', $payload)->assertForbidden();

        $this->actingAs($employee, 'sanctum');
        $this->getJson(self::LIABILITY_API)->assertForbidden();
        $this->getJson($url)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.document.items.0.assetType', 'Laptop')->assertJsonPath('data.canAcknowledge', true);
        $this->postJson($url.'/acknowledge', [...$payload, 'accepted' => false])->assertUnprocessable();
        $this->postJson($url.'/acknowledge', [...$payload, 'templateVersion' => 'stale'])->assertConflict();
        $this->postJson($url.'/acknowledge', $payload)->assertUnprocessable()->assertJsonValidationErrors('signature');
        $this->assertNull($asset->refresh()->received_by);
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $signed = $this->postJson($url.'/acknowledge', $payload)->assertOk()
            ->assertJsonPath('data.status', AssetLiabilityForm::ACKNOWLEDGED)
            ->assertJsonPath('data.signature', self::SIGNATURE)->json('data');
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => null]);
        $this->postJson($url.'/acknowledge', $payload)->assertOk()
            ->assertJsonPath('data.acknowledgedAt', $signed['acknowledgedAt'])->assertJsonPath('data.signature', self::SIGNATURE);
        $this->assertNotSame(self::SIGNATURE, $form->refresh()->getRawOriginal('signature'));
        $this->assertSame('Assigned', $asset->refresh()->availability);
        $this->assertSame($employee->name, $asset->issued_to);
        $this->assertSame($employee->name, $asset->received_by);

        $this->actingAs($reviewer, 'sanctum');
        $this->getJson('/api/asset_inventory/devices/'.$asset->uuid)->assertOk()
            ->assertJsonPath('data.issuedTo', $employee->name)
            ->assertJsonPath('data.receivedBy', $employee->name)
            ->assertJsonPath('data.availability', 'Assigned');
        $this->getJson(self::API.'/'.$request)->assertOk()->assertJsonPath('data.status', AssetItemRequest::ISSUED)
            ->assertJsonPath('data.issuedAssetTag', $asset->asset_tag);
        $this->getJson(self::LIABILITY_API.'?status=Acknowledged&search=EMP-100')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonMissingPath('data.0.signature');
        $this->postJson($url.'/void', ['reason' => 'Too late'])->assertConflict();
        $this->postJson($url.'/resend')->assertConflict();
    }

    public function test_liability_forms_list_an_id_for_every_employee_and_an_access_badge_for_leaders(): void
    {
        $employee = $this->employee();
        $reviewer = $this->user('reviewer');
        $this->approveItem($reviewer, $this->values($employee, $this->asset()));
        $this->assertSame(
            ['Laptop', 'ID & Lanyard'],
            array_column(AssetLiabilityForm::sole()->document['items'], 'assetType'),
        );

        DB::table('e_r_leaders')->insert(['user_id' => $employee->id]);
        $this->approveItem($reviewer, $this->values($employee, $this->asset('LT-002')));
        $form = AssetLiabilityForm::latest('id')->firstOrFail();
        $this->assertSame(
            ['Laptop', 'ID & Lanyard', 'Access Badge/RFID'],
            array_column($form->document['items'], 'assetType'),
        );

        // The extra rows must not block acknowledgment of the issued asset.
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $this->actingAs($employee, 'sanctum')
            ->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge', [
                'accepted' => true, 'templateVersion' => $form->template_version,
            ])->assertOk()->assertJsonPath('data.status', AssetLiabilityForm::ACKNOWLEDGED);
    }

    public function test_standard_issue_backfill_adds_missing_rows_once_and_removes_only_its_own_rows(): void
    {
        $employee = $this->employee();
        $reviewer = $this->user('reviewer');
        $this->approveItem($reviewer, $this->values($employee, $this->asset()));
        $legacy = AssetLiabilityForm::sole();
        $laptop = $legacy->document['items'][0];
        // A form saved before the rows became automatic.
        $legacy->update(['document' => [...$legacy->document, 'items' => [$laptop]]]);
        $this->approveItem($reviewer, $this->values($employee, $this->asset('LT-002')));
        $current = AssetLiabilityForm::latest('id')->firstOrFail();
        DB::table('e_r_leaders')->insert(['user_id' => $employee->id]);

        $migration = require database_path('migrations/2026_12_15_000000_add_standard_issue_items_to_asset_liability_forms.php');
        $migration->up();
        $migration->up();

        $items = $legacy->refresh()->document['items'];
        $this->assertSame($laptop, $items[0]);
        $this->assertSame(['Laptop', 'ID & Lanyard', 'Access Badge/RFID'], array_column($items, 'assetType'));
        $this->assertSame(
            ['Laptop', 'ID & Lanyard', 'Access Badge/RFID'],
            array_column($current->refresh()->document['items'], 'assetType'),
        );

        $migration->down();

        $this->assertSame([$laptop], $legacy->refresh()->document['items']);
        $this->assertSame(
            ['Laptop', 'ID & Lanyard'],
            array_column($current->refresh()->document['items'], 'assetType'),
        );
    }

    public function test_item_request_exposes_pending_acknowledgment_only_to_users_who_may_acknowledge(): void
    {
        $recipient = $this->user('admin-recipient');
        DB::table('account_employees')->insert([
            'user_id' => $recipient->id, 'employee_id' => 'EMP-200', 'status' => 'Regular',
            'eogs_email' => 'admin-recipient.eogs@example.test', 'signature' => self::SIGNATURE,
        ]);
        $creator = $this->user('creator');
        $asset = $this->asset();
        $values = $this->values($recipient, $asset);
        $values['approverIds'][2] = $recipient->id;

        $this->actingAs($creator, 'sanctum');
        $uuid = $this->postJson(self::API, $values)->assertCreated()->json('data.uuid');
        $itemUrl = self::API.'/'.$uuid;
        $this->actingAs($recipient, 'sanctum');
        $this->getJson($itemUrl)->assertOk()->assertJsonPath('data.liabilityFormUuid', null);

        foreach (array_keys(config('item_request.steps')) as $index => $step) {
            $this->actingAs(User::find($values['approverIds'][$index]), 'sanctum');
            $response = $this->postJson($itemUrl.'/approve', ['step' => $step])->assertOk();
        }
        $form = AssetLiabilityForm::sole();
        $response->assertJsonPath('data.liabilityFormUuid', $form->uuid);
        $this->getJson($itemUrl)->assertOk()->assertJsonPath('data.liabilityFormUuid', $form->uuid);
        $this->getJson(self::API)->assertOk()->assertJsonMissingPath('data.0.liabilityFormUuid');

        $recipient->forceFill(['email_verified_at' => null])->save();
        $this->actingAs($recipient, 'sanctum');
        $this->getJson($itemUrl)->assertOk()->assertJsonPath('data.liabilityFormUuid', null);
        $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge', [
            'accepted' => true, 'templateVersion' => $form->template_version,
        ])->assertForbidden();
        $recipient->forceFill(['email_verified_at' => now()])->save();

        $this->actingAs($creator, 'sanctum');
        $this->getJson($itemUrl)->assertOk()->assertJsonPath('data.liabilityFormUuid', $form->uuid);
        $payload = ['accepted' => true, 'templateVersion' => $form->template_version];
        $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge', $payload)->assertForbidden();

        $this->actingAs($recipient, 'sanctum');
        $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge-on-behalf', [...$payload, 'note' => 'Signing for myself.'])
            ->assertForbidden();
        $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge', $payload)->assertOk()
            ->assertJsonPath('data.status', AssetLiabilityForm::ACKNOWLEDGED);
        $this->getJson($itemUrl)->assertOk()->assertJsonPath('data.liabilityFormUuid', null)
            ->assertJsonPath('data.status', AssetItemRequest::ISSUED);
        $this->assertSame('Assigned', $asset->refresh()->availability);
        $this->assertSame($recipient->name, $asset->issued_to);
        $this->assertSame($recipient->name, $asset->received_by);
        $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge', $payload)->assertOk();
    }

    public function test_requester_can_acknowledge_when_also_the_assigned_recipient(): void
    {
        $recipient = $this->user('self-recipient');
        DB::table('account_employees')->insert([
            'user_id' => $recipient->id, 'employee_id' => 'EMP-201', 'status' => 'Regular',
            'signature' => self::SIGNATURE,
        ]);
        $asset = $this->asset();
        $uuid = $this->approveItem($recipient, $this->values($recipient, $asset));
        $form = AssetLiabilityForm::sole();

        $this->actingAs($recipient, 'sanctum');
        $this->getJson(self::API.'/'.$uuid)->assertOk()->assertJsonPath('data.liabilityFormUuid', $form->uuid);
        $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge', [
            'accepted' => true, 'templateVersion' => $form->template_version,
        ])->assertOk()->assertJsonPath('data.status', AssetLiabilityForm::ACKNOWLEDGED);
        $this->getJson(self::API.'/'.$uuid)->assertOk()->assertJsonPath('data.status', AssetItemRequest::ISSUED)
            ->assertJsonPath('data.liabilityFormUuid', null);
    }

    public function test_admin_acknowledges_on_behalf_with_own_signature_and_a_required_note(): void
    {
        $employee = $this->employee();
        $asset = $this->asset();
        $itemUrl = self::API.'/'.$this->approveItem($this->user('reviewer'), $this->values($employee, $asset));
        $form = AssetLiabilityForm::sole();
        $url = self::LIABILITY_API.'/'.$form->uuid;
        $payload = ['accepted' => true, 'templateVersion' => $form->template_version, 'note' => 'Received the laptop in person.'];

        $this->actingAs($employee, 'sanctum');
        $this->getJson($url)->assertOk()->assertJsonPath('data.canAcknowledgeOnBehalf', false);
        $this->postJson($url.'/acknowledge-on-behalf', $payload)->assertForbidden();
        $confirmer = $this->user('creator');
        $confirmer->forceFill(['email_verified_at' => null])->save();
        $this->actingAs($confirmer, 'sanctum');
        $this->postJson($url.'/acknowledge-on-behalf', $payload)->assertForbidden();
        $confirmer->forceFill(['email_verified_at' => now()])->save();

        $this->getJson($url)->assertOk()->assertJsonPath('data.canAcknowledgeOnBehalf', true)
            ->assertJsonPath('data.canAcknowledge', false)->assertJsonPath('data.acknowledgedOnBehalf', false);
        $this->postJson($url.'/acknowledge-on-behalf', [...$payload, 'accepted' => false, 'note' => 'No'])
            ->assertUnprocessable()->assertJsonValidationErrors(['accepted', 'note']);
        $this->postJson($url.'/acknowledge-on-behalf', [...$payload, 'templateVersion' => 'stale'])->assertConflict();
        // The employee's signature must never stand in for the confirming admin's.
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $this->postJson($url.'/acknowledge-on-behalf', $payload)->assertUnprocessable()->assertJsonValidationErrors('signature');
        $this->assertSame(AssetLiabilityForm::PENDING, $form->refresh()->status);
        $this->assertSame('Available', $asset->refresh()->availability);
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => null]);
        DB::table('account_employees')->insert([
            'user_id' => $confirmer->id, 'employee_id' => 'EMP-300', 'status' => 'Regular', 'signature' => self::SIGNATURE,
        ]);

        $signed = $this->postJson($url.'/acknowledge-on-behalf', $payload)->assertOk()
            ->assertJsonPath('data.status', AssetLiabilityForm::ACKNOWLEDGED)
            ->assertJsonPath('data.acknowledgedOnBehalf', true)
            ->assertJsonPath('data.printedName', $confirmer->name)
            ->assertJsonPath('data.employeeName', $employee->name)
            ->assertJsonPath('data.signature', self::SIGNATURE)
            ->assertJsonPath('data.acknowledgmentNote', $payload['note'])
            ->assertJsonPath('data.canAcknowledgeOnBehalf', false)->json('data');
        $this->assertSame($confirmer->id, (int) $form->refresh()->acknowledged_by);
        $this->assertSame('Assigned', $asset->refresh()->availability);
        $this->assertSame($employee->name, $asset->issued_to);
        $this->assertSame($employee->name, $asset->received_by);
        $this->getJson($itemUrl)->assertOk()->assertJsonPath('data.status', AssetItemRequest::ISSUED)
            ->assertJsonPath('data.liabilityFormUuid', null);
        $this->postJson($url.'/acknowledge-on-behalf', [...$payload, 'note' => 'Submitted twice.'])->assertOk()
            ->assertJsonPath('data.acknowledgedAt', $signed['acknowledgedAt'])
            ->assertJsonPath('data.acknowledgmentNote', $payload['note']);

        $this->actingAs($employee, 'sanctum');
        $this->getJson($url)->assertOk()->assertJsonPath('data.acknowledgedOnBehalf', true)
            ->assertJsonPath('data.printedName', $confirmer->name)->assertJsonMissingPath('data.acknowledgmentNote');
    }

    public function test_missing_on_behalf_columns_block_acknowledgment_before_any_inventory_changes(): void
    {
        $employee = $this->employee();
        $part = AssetPart::create([
            'asset_tag' => 'PART-001', 'part_type' => 'Adapter', 'name' => 'Adapter',
            'status' => 'Working', 'quantity' => 2,
        ]);
        $uuid = $this->approveItem($this->user('reviewer'), [
            ...$this->values($employee, $this->asset()), 'assetType' => 'parts', 'assetUuid' => $part->uuid,
        ]);
        $confirmer = $this->user('confirmer');
        DB::table('account_employees')->insert([
            'user_id' => $confirmer->id, 'employee_id' => 'EMP-300', 'status' => 'Regular',
            'signature' => self::SIGNATURE,
        ]);
        $this->actingAs($confirmer, 'sanctum');
        $form = AssetLiabilityForm::sole();
        $itemRequest = AssetItemRequest::where('uuid', $uuid)->firstOrFail();
        $originalPart = $part->refresh()->getRawOriginal();
        $originalRequest = $itemRequest->getRawOriginal();
        $originalForm = $form->getRawOriginal();
        (require database_path('migrations/2026_12_02_000000_add_on_behalf_to_asset_liability_forms.php'))->down();

        foreach (['both missing', 'note missing'] as $case) {
            $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge-on-behalf', [
                'accepted' => true, 'templateVersion' => $form->template_version, 'note' => 'Received in person.',
            ])->assertConflict()->assertJsonPath('message',
                'Acknowledgment on behalf is unavailable until the liability database update is applied. Ask your administrator to run the pending migration, then reload this form.');
            $this->assertSame($originalPart, $part->refresh()->getRawOriginal());
            $this->assertSame($originalRequest, $itemRequest->refresh()->getRawOriginal());
            $this->assertSame(
                array_diff_key($originalForm, array_flip(['acknowledged_on_behalf', 'acknowledgment_note'])),
                array_diff_key($form->refresh()->getRawOriginal(), array_flip(['acknowledged_on_behalf', 'acknowledgment_note'])),
            );
            if ($case === 'both missing') {
                Schema::table('asset_liability_forms', fn (Blueprint $table) => $table->boolean('acknowledged_on_behalf')->default(false));
            }
        }
    }

    public function test_monitor_recipient_is_updated_only_on_acknowledgment(): void
    {
        $employee = $this->employee();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $monitor = AssetMonitor::create([
            'asset_tag' => 'MON-01', 'brand' => 'Display Co', 'model' => 'Display',
            'status' => 'Working', 'availability' => 'Available',
            'issued_to' => 'Previous employee', 'received_by' => 'Previous employee',
        ]);
        $reviewer = $this->user('reviewer');
        $values = [...$this->values($employee, $this->asset()), 'assetType' => 'monitors', 'assetUuid' => $monitor->uuid];
        $request = $this->approveItem($reviewer, $values);
        $form = AssetLiabilityForm::sole();

        $this->assertSame('Available', $monitor->refresh()->availability);
        $this->assertSame('Previous employee', $monitor->issued_to);
        $this->assertSame('Previous employee', $monitor->received_by);
        $this->actingAs($employee, 'sanctum')
            ->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge', [
                'accepted' => true, 'templateVersion' => $form->template_version,
            ])->assertOk()->assertJsonPath('data.status', AssetLiabilityForm::ACKNOWLEDGED);

        $this->actingAs($reviewer, 'sanctum')
            ->getJson('/api/asset_inventory/monitors/'.$monitor->uuid)->assertOk()
            ->assertJsonPath('data.availability', 'Assigned')
            ->assertJsonPath('data.issuedTo', $employee->name)
            ->assertJsonPath('data.receivedBy', $employee->name);
        $this->getJson(self::API.'/'.$request)->assertOk()->assertJsonPath('data.status', AssetItemRequest::ISSUED);
    }

    public function test_digital_acknowledgment_writes_the_issuance_ledger_and_restock_waits_for_inspection(): void
    {
        $employee = $this->employee();
        $asset = $this->asset();
        $reviewer = $this->user('reviewer');
        $requestUuid = $this->approveItem($reviewer, $this->values($employee, $asset));
        $form = AssetLiabilityForm::sole();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);

        $this->actingAs($employee, 'sanctum')
            ->postJson(self::LIABILITY_API.'/'.$form->uuid.'/acknowledge', [
                'accepted' => true, 'templateVersion' => $form->template_version,
            ])->assertOk();
        try {
            app(AssetUsageGuard::class)->ensureDeletable($asset);
            $this->fail('An actively issued asset should not be deletable.');
        } catch (HttpException $exception) {
            $this->assertSame(409, $exception->getStatusCode());
        }
        $this->assertDatabaseHas('asset_liability_form_assets', [
            'liability_form_id' => $form->id,
            'asset_category' => 'devices',
            'asset_id' => $asset->id,
            'issued_to_user_id' => $employee->id,
            'issued_by' => $employee->id,
            'backfilled' => false,
        ]);

        $admin = $this->user('return-recorder');
        $this->actingAs($employee, 'sanctum')->getJson(self::RETURN_API.'/issued')->assertForbidden();
        $this->actingAs($admin, 'sanctum')
            ->getJson(self::RETURN_API.'/issued?category=devices')->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.assetUuid', $asset->uuid)
            ->assertJsonPath('data.0.employeeName', $employee->name)
            ->assertJsonPath('data.0.liabilityFormUuid', $form->uuid);

        $returnUuid = $this->postJson(self::RETURN_API, [
            'assetCategory' => 'devices', 'assetUuid' => $asset->uuid,
            'liabilityFormUuid' => $form->uuid,
            'reason' => 'Replacement', 'condition' => 'Good',
        ])->assertCreated()
            ->assertJsonPath('data.status', AssetReturn::PENDING_INSPECTION)
            ->assertJsonPath('data.liabilityFormUuid', $form->uuid)
            ->json('data.uuid');
        $this->assertSame('Unavailable', $asset->refresh()->availability);
        $this->assertNull($asset->issued_to);
        $this->assertSame(0, AssetLiabilityFormAsset::held()->count());
        $this->getJson(self::RETURN_API.'/issued?category=devices')->assertOk()->assertJsonPath('meta.total', 0);
        $this->postJson(self::API, $this->values($employee, $asset))
            ->assertUnprocessable()->assertJsonValidationErrors('assetUuid');
        $guard = app(AssetUsageGuard::class);
        foreach (['ensureEditable', 'ensureDeletable'] as $method) {
            try {
                $guard->{$method}($asset);
                $this->fail('Pending inspection should block asset changes.');
            } catch (HttpException $exception) {
                $this->assertSame(409, $exception->getStatusCode());
            }
        }

        $this->postJson(self::RETURN_API.'/'.$returnUuid.'/inspect', ['disposition' => 'restock'])
            ->assertOk()->assertJsonPath('data.status', AssetReturn::RESTOCKED)
            ->assertJsonPath('data.inspectedBy', $admin->name);
        $this->getJson(self::RETURN_API.'?status='.urlencode(AssetReturn::RESTOCKED))->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.uuid', $returnUuid);
        $this->assertSame('Available', $asset->refresh()->availability);
        $this->assertSame('Working', $asset->status);
        $this->postJson(self::API, $this->values($employee, $asset))->assertCreated();
        $this->postJson(self::RETURN_API.'/'.$returnUuid.'/inspect', ['disposition' => 'dispose'])
            ->assertConflict();
        $this->assertSame(AssetItemRequest::ISSUED, AssetItemRequest::where('uuid', $requestUuid)->value('status'));

        $filterEmployee = $this->user('return-filter-employee', User::ROLE_EMPLOYEE);
        $departmentId = DB::table('departments')->insertGetId(['name' => 'Operations']);
        DB::table('account_employees')->insert([
            'user_id' => $filterEmployee->id,
            'department_id' => $departmentId,
            'employee_id' => 'EMP-101',
            'status' => 'Regular',
        ]);
        $filterAsset = $this->asset('LT-FILTER');
        $this->approveItem($reviewer, $this->values($filterEmployee, $filterAsset));
        $filterForm = AssetLiabilityForm::where('employee_name', $filterEmployee->name)->latest('id')->firstOrFail();
        DB::table('account_employees')->where('user_id', $filterEmployee->id)->update(['signature' => self::SIGNATURE]);
        $this->actingAs($filterEmployee, 'sanctum')
            ->postJson(self::LIABILITY_API.'/'.$filterForm->uuid.'/acknowledge', [
                'accepted' => true, 'templateVersion' => $filterForm->template_version,
            ])->assertOk();
        $filterReturnUuid = $this->actingAs($admin, 'sanctum')
            ->postJson(self::RETURN_API, [
                'assetCategory' => 'devices',
                'assetUuid' => $filterAsset->uuid,
                'liabilityFormUuid' => $filterForm->uuid,
                'reason' => 'Termination',
                'condition' => 'Damaged',
            ])->assertCreated()->json('data.uuid');

        $this->getJson(self::RETURN_API.'?reason=Termination&condition=Damaged')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.uuid', $filterReturnUuid);
        $this->getJson(self::RETURN_API.'?reason=Termination&condition=Good')->assertOk()
            ->assertJsonPath('meta.total', 0);
        $this->getJson(self::RETURN_API.'?condition=Damaged')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.uuid', $filterReturnUuid);
        $this->getJson(self::RETURN_API.'?reason=Unknown')->assertUnprocessable()
            ->assertJsonValidationErrors('reason');
        $this->getJson(self::RETURN_API.'?condition=Unknown')->assertUnprocessable()
            ->assertJsonValidationErrors('condition');
    }

    public function test_paper_asset_returns_apply_category_dispositions_and_restore_stock_only_after_restock(): void
    {
        $employee = $this->employee();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $device = $this->asset('LT-RETURN');
        $monitor = AssetMonitor::create([
            'asset_tag' => 'MON-RETURN', 'monitor_type' => 'LCD', 'brand' => 'AOC',
            'status' => 'Deployed', 'availability' => 'Available',
        ]);
        $other = AssetOtherAsset::create([
            'asset_tag' => 'OTHER-RETURN', 'name' => 'Office Chair', 'category' => 'Furniture', 'status' => 'Available',
        ]);
        $unit = AssetSystemUnit::create([
            'asset_tag' => 'SU-RETURN', 'name' => 'Workstation', 'system_type' => 'Desktop', 'status' => 'Available',
        ]);
        $part = AssetPart::create([
            'asset_tag' => 'PART-RETURN', 'name' => 'Adapter', 'part_type' => 'Adapter',
            'quantity' => 2, 'status' => 'Working',
        ]);
        $peripheral = AssetPeripheral::create([
            'asset_tag' => 'PER-RETURN', 'peripheral_type' => 'Headset', 'quantity' => 2, 'status' => 'Active',
        ]);
        $profileId = DB::table('account_employees')->where('user_id', $employee->id)->value('id');
        $paperFormUuid = $this->actingAs($this->user('paper-return-recorder'), 'sanctum')
            ->postJson(self::LIABILITY_API.'/paper', [
                'employeeProfileId' => $profileId,
                'signedDate' => '2025-01-08',
                'items' => [
                    ['assetCategory' => 'devices', 'assetUuid' => $device->uuid],
                    ['assetCategory' => 'monitors', 'assetUuid' => $monitor->uuid],
                    ['assetCategory' => 'other_assets', 'assetUuid' => $other->uuid],
                    ['assetCategory' => 'system_units', 'assetUuid' => $unit->uuid],
                    ['assetCategory' => 'parts', 'assetUuid' => $part->uuid],
                    ['assetCategory' => 'peripherals', 'assetUuid' => $peripheral->uuid],
                ],
            ])->assertCreated()->json('data.uuid');

        $assets = [
            'devices' => $device,
            'monitors' => $monitor,
            'other_assets' => $other,
            'system_units' => $unit,
            'parts' => $part,
            'peripherals' => $peripheral,
        ];
        $dispositions = [
            'devices' => 'restock',
            'monitors' => 'dispose',
            'other_assets' => 'dispose',
            'system_units' => 'restock',
            'parts' => 'restock',
            'peripherals' => 'dispose',
        ];
        $returnUuids = [];
        foreach ($assets as $category => $asset) {
            $returnUuids[$category] =             $this->postJson(self::RETURN_API, [
                'assetCategory' => $category, 'assetUuid' => $asset->uuid,
                'liabilityFormUuid' => $paperFormUuid,
                'reason' => 'Replacement', 'condition' => 'Good',
            ])->assertCreated()->assertJsonPath('data.status', AssetReturn::PENDING_INSPECTION)
                ->json('data.uuid');
        }

        $this->assertSame('Unavailable', $device->refresh()->availability);
        $this->assertSame('In Maintenance', $other->refresh()->status);
        $this->assertSame('Maintenance', $unit->refresh()->status);
        $this->assertSame(1, $part->refresh()->quantity);
        $this->assertSame(1, $peripheral->refresh()->quantity);
        $this->postJson(self::API, [
            ...$this->values($employee, $this->asset('LT-OTHER-REQUEST')),
            'assetType' => 'other_assets',
            'assetUuid' => $other->uuid,
        ])->assertUnprocessable()->assertJsonValidationErrors('assetUuid');

        foreach ($assets as $category => $asset) {
            $status = $dispositions[$category] === 'restock' ? AssetReturn::RESTOCKED : AssetReturn::FOR_DISPOSAL;
            $this->postJson(self::RETURN_API.'/'.$returnUuids[$category].'/inspect', [
                'disposition' => $dispositions[$category],
            ])->assertOk()->assertJsonPath('data.status', $status);
        }

        $this->assertSame(['Available', 'Working', 'Good'], [
            $device->refresh()->availability, $device->status, $device->condition,
        ]);
        $this->assertSame(['Unavailable', 'Out of Service'], [$monitor->refresh()->availability, $monitor->status]);
        $this->assertSame('Retired', $other->refresh()->status);
        $this->assertSame('Available', $unit->refresh()->status);
        $this->assertSame(2, $part->refresh()->quantity);
        $this->assertSame(1, $peripheral->refresh()->quantity);
    }

    public function test_stock_return_targets_the_selected_issuance_when_multiple_employees_hold_the_same_item(): void
    {
        $firstEmployee = $this->employee();
        $secondEmployee = $this->user('second-stock-employee', User::ROLE_EMPLOYEE);
        DB::table('account_employees')->insert([
            'user_id' => $secondEmployee->id, 'employee_id' => 'EMP-200', 'status' => 'Regular',
            'signature' => self::SIGNATURE,
        ]);
        DB::table('account_employees')->where('user_id', $firstEmployee->id)->update(['signature' => self::SIGNATURE]);
        $part = AssetPart::create([
            'asset_tag' => 'PART-MULTI', 'name' => 'Power Adapter', 'part_type' => 'Adapter',
            'quantity' => 2, 'status' => 'Working',
        ]);
        $admin = $this->user('stock-return-recorder');
        $this->actingAs($admin, 'sanctum');
        $formUuids = [];
        foreach ([
            [$firstEmployee, DB::table('account_employees')->where('user_id', $firstEmployee->id)->value('id')],
            [$secondEmployee, DB::table('account_employees')->where('user_id', $secondEmployee->id)->value('id')],
        ] as [$employee, $profileId]) {
            $formUuids[] = $this->postJson(self::LIABILITY_API.'/paper', [
                'employeeProfileId' => $profileId,
                'signedDate' => '2025-01-08',
                'items' => [['assetCategory' => 'parts', 'assetUuid' => $part->uuid]],
            ])->assertCreated()->json('data.uuid');
        }
        $this->assertSame(0, $part->refresh()->quantity);

        $issued = $this->getJson(self::RETURN_API.'/issued?category=parts')->assertOk()
            ->assertJsonPath('meta.total', 2)->json('data');
        $firstIssuance = collect($issued)->firstWhere('liabilityFormUuid', $formUuids[0]);
        $this->assertSame($firstEmployee->name, $firstIssuance['employeeName']);
        $this->getJson(self::RETURN_API.'/issued?search=EMP-100')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.liabilityFormUuid', $formUuids[0]);
        $returnUuid = $this->postJson(self::RETURN_API, [
            'assetCategory' => 'parts', 'assetUuid' => $part->uuid,
            'liabilityFormUuid' => $firstIssuance['liabilityFormUuid'],
            'reason' => 'Replacement', 'condition' => 'Good',
        ])->assertCreated()->assertJsonPath('data.employeeName', $firstEmployee->name)->json('data.uuid');
        $this->assertSame(0, $part->refresh()->quantity);

        $this->postJson(self::RETURN_API.'/'.$returnUuid.'/inspect', ['disposition' => 'restock'])
            ->assertOk()->assertJsonPath('data.status', AssetReturn::RESTOCKED);
        $this->assertSame(1, $part->refresh()->quantity);
        $this->getJson(self::SEARCH_API.'?search=PART-MULTI')->assertOk()
            ->assertJsonPath('data.0.issuedTo', $secondEmployee->name);
        $this->getJson(self::RETURN_API.'/issued?category=parts')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.liabilityFormUuid', $formUuids[1]);
    }

    public function test_digital_issuance_backfill_is_reversible_and_preserves_live_ledger_rows(): void
    {
        $employee = $this->employee();
        $reviewer = $this->user('reviewer');
        $liveAsset = $this->asset('LT-LIVE');
        $liveRequestUuid = $this->approveItem($reviewer, $this->values($employee, $liveAsset));
        $liveForm = AssetLiabilityForm::where('item_request_id', AssetItemRequest::where('uuid', $liveRequestUuid)->value('id'))
            ->firstOrFail();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $this->actingAs($employee, 'sanctum')
            ->postJson(self::LIABILITY_API.'/'.$liveForm->uuid.'/acknowledge', [
                'accepted' => true, 'templateVersion' => $liveForm->template_version,
            ])->assertOk();

        $legacyAsset = $this->asset('LT-LEGACY');
        $legacyRequestUuid = $this->approveItem($reviewer, $this->values($employee, $legacyAsset));
        $legacyRequest = AssetItemRequest::where('uuid', $legacyRequestUuid)->firstOrFail();
        $legacyForm = $legacyRequest->liabilityForm()->firstOrFail();
        $legacyRequest->update(['status' => AssetItemRequest::ISSUED, 'reservation_active' => null]);
        $legacyForm->update([
            'status' => AssetLiabilityForm::ACKNOWLEDGED,
            'acknowledged_by' => $employee->id,
            'acknowledged_at' => now(),
        ]);
        $legacyAsset->update([
            'availability' => 'Assigned', 'issued_to' => $employee->name, 'received_by' => $employee->name,
        ]);

        $migration = require database_path('migrations/2026_12_11_000001_add_backfilled_to_asset_liability_form_assets.php');
        $migration->down();
        $migration->up();

        $this->assertDatabaseHas('asset_liability_form_assets', [
            'liability_form_id' => $liveForm->id, 'asset_id' => $liveAsset->id, 'backfilled' => false,
        ]);
        $this->assertDatabaseHas('asset_liability_form_assets', [
            'liability_form_id' => $legacyForm->id, 'asset_id' => $legacyAsset->id, 'backfilled' => true,
        ]);
        $migration->down();

        $this->assertDatabaseHas('asset_liability_form_assets', [
            'liability_form_id' => $liveForm->id, 'asset_id' => $liveAsset->id,
        ]);
        $this->assertDatabaseMissing('asset_liability_form_assets', [
            'liability_form_id' => $legacyForm->id, 'asset_id' => $legacyAsset->id,
        ]);
    }

    public function test_changed_inventory_blocks_acknowledgment_and_void_releases_the_reservation(): void
    {
        $employee = $this->employee();
        $asset = $this->asset();
        $reviewer = $this->user('reviewer');
        $values = $this->values($employee, $asset);
        $request = $this->approveItem($reviewer, $values);
        $form = AssetLiabilityForm::sole();
        $url = self::LIABILITY_API.'/'.$form->uuid;
        $this->postJson($url.'/void', [])->assertUnprocessable()->assertJsonValidationErrors('reason');
        $asset->update(['condition' => 'Damaged']);
        $this->actingAs($employee, 'sanctum');
        $this->postJson($url.'/acknowledge', ['accepted' => true, 'templateVersion' => $form->template_version])
            ->assertConflict();
        $this->postJson($url.'/void', ['reason' => 'Unauthorized'])->assertForbidden();
        $this->actingAs($reviewer, 'sanctum');
        $this->postJson($url.'/void', ['reason' => 'Condition changed'])->assertOk()
            ->assertJsonPath('data.status', AssetLiabilityForm::VOIDED)
            ->assertJsonPath('data.voidReason', 'Condition changed');
        $this->getJson(self::API.'/'.$request)->assertOk()->assertJsonPath('data.status', AssetItemRequest::CANCELLED);
        $this->postJson(self::API, $values)->assertCreated();
    }

    public function test_failed_resend_is_reported_and_leaves_form_pending(): void
    {
        $this->approveItem($this->user('reviewer'), $this->values($this->employee(), $this->asset()));
        $form = AssetLiabilityForm::sole();
        $sentAt = $form->email_sent_at;
        Mail::shouldReceive('send')->once()->andThrow(new TransportException('Test transport unavailable'));

        $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/resend')->assertStatus(500);
        $this->assertSame(AssetLiabilityForm::PENDING, $form->refresh()->status);
        $this->assertEquals($sentAt, $form->email_sent_at);
    }

    public function test_failed_automatic_approval_email_is_reported_without_rolling_back_creation(): void
    {
        $this->actingAs($this->user('creator'), 'sanctum');
        $values = $this->values($this->employee(), $this->asset());
        Exceptions::fake();
        Mail::shouldReceive('send')->once()->andThrow(new TransportException('Test transport unavailable'));

        $uuid = $this->postJson(self::API, $values)->assertCreated()->json('data.uuid');
        Exceptions::assertReported(TransportException::class);
        $this->getJson(self::API.'/'.$uuid)->assertOk()->assertJsonPath('data.status', AssetItemRequest::PENDING);
        Queue::assertNothingPushed();
    }

    public function test_failed_automatic_liability_email_does_not_prevent_the_outcome_notice(): void
    {
        $this->actingAs($this->user('reviewer'), 'sanctum');
        $values = $this->values($this->employee(), $this->asset());
        $uuid = $this->postJson(self::API, $values)->assertCreated()->json('data.uuid');
        foreach (['department_head', 'asset_custodian'] as $index => $step) {
            $this->actingAs(User::find($values['approverIds'][$index]), 'sanctum');
            $this->postJson(self::API.'/'.$uuid.'/approve', ['step' => $step])->assertOk();
        }

        Exceptions::fake();
        $attempts = 0;
        Mail::shouldReceive('send')->twice()->andReturnUsing(function () use (&$attempts) {
            if (++$attempts === 1) {
                throw new TransportException('Test transport unavailable');
            }
            return null;
        });
        $this->actingAs(User::find($values['approverIds'][2]), 'sanctum');
        $this->postJson(self::API.'/'.$uuid.'/approve', ['step' => 'general_manager'])
            ->assertOk()->assertJsonPath('data.status', AssetItemRequest::APPROVED);
        Exceptions::assertReported(TransportException::class);
        $form = AssetLiabilityForm::sole();
        $this->assertSame(AssetLiabilityForm::PENDING, $form->status);
        $this->assertNull($form->email_sent_at);
        $this->assertSame(2, $attempts);
    }

    public function test_suppressed_resend_is_not_reported_as_success(): void
    {
        $this->approveItem($this->user('reviewer'), $this->values($this->employee(), $this->asset()));
        $form = AssetLiabilityForm::sole();
        $sentAt = $form->email_sent_at;
        Mail::shouldReceive('send')->once()->andReturnNull();

        $this->postJson(self::LIABILITY_API.'/'.$form->uuid.'/resend')->assertConflict();
        $this->assertEquals($sentAt, $form->refresh()->email_sent_at);
    }

    public function test_email_link_returns_to_the_assignees_signing_page_after_login(): void
    {
        $this->withoutVite();
        config(['inertia.testing.page_paths' => [resource_path('js/app/pages')]]);
        $employee = $this->employee();
        $reviewer = $this->user('reviewer');
        $this->approveItem($reviewer, $this->values($employee, $this->asset()));
        $form = AssetLiabilityForm::sole();
        $url = route(AssetLiabilityForm::SIGNING_ROUTE, $form);

        $wrongAccount = 'acknowledgment/liability_form/wrong_account/page';
        $this->actingAs($reviewer, 'web')->get($url)->assertOk()->assertInertia(fn ($page) => $page
            ->component($wrongAccount)->where('reason', 'wrong_account')
            ->where('assignedEmailHint', 'e***@example.test')
            ->where('adminDetailUrl', '/accounts/administrator/asset_inventory/liability_form/'.$form->uuid)
            ->missing('id'));
        $this->actingAs($this->user('other-employee', User::ROLE_EMPLOYEE), 'web')->get($url)->assertOk()
            ->assertInertia(fn ($page) => $page->component($wrongAccount)
                ->where('reason', 'wrong_account')->where('adminDetailUrl', null));
        $employee->forceFill(['email_verified_at' => null])->save();
        $this->actingAs($employee, 'web')->get($url)->assertOk()->assertInertia(fn ($page) => $page
            ->component($wrongAccount)->where('reason', 'unverified')->where('assignedEmailHint', null));
        $employee->forceFill(['email_verified_at' => now()])->save();
        auth()->guard('web')->logout();
        $this->get($url)->assertRedirect(route('login'))->assertSessionHas('url.intended', $url);
        $login = $this->post(route('auth.login'), ['login_id' => $employee->email, 'password' => 'password']);
        $login->assertRedirect($url);
        $this->assertAuthenticatedAs($employee, 'web');
        $cookie = $login->getCookie(config('session.cookie'));
        $this->withCookie($cookie->getName(), $cookie->getValue());
        $this->get($url)->assertOk()->assertInertia(fn ($page) => $page
            ->component('acknowledgment/liability_form/page')
            ->where('id', $form->uuid));
    }

    public function test_admin_detail_page_passes_the_form_uuid_to_inertia(): void
    {
        $this->withoutVite()->withoutMiddleware(EnsureAccountEmployeeComplete::class);
        config(['inertia.testing.page_paths' => [resource_path('js/app/pages')]]);
        $reviewer = $this->user('reviewer');
        $this->approveItem($reviewer, $this->values($this->employee(), $this->asset()));
        $form = AssetLiabilityForm::sole();

        $this->actingAs($reviewer, 'web')->get('/accounts/administrator/asset_inventory/liability_form/'.$form->uuid)
            ->assertOk()->assertInertia(fn ($page) => $page
            ->component('accounts/_administrator/asset_inventory/liability_form/id/page')
            ->where('id', $form->uuid));
    }

    public function test_stock_is_decremented_only_once_and_final_approval_rolls_back_if_asset_is_missing(): void
    {
        $employee = $this->employee();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $reviewer = $this->user('reviewer');
        $this->actingAs($reviewer, 'sanctum');
        $asset = $this->asset();
        $values = $this->values($employee, $asset);
        $item = $this->postJson(self::API, $values)->assertCreated()->json('data.uuid');
        foreach (['department_head', 'asset_custodian'] as $index => $step) {
            $this->actingAs(User::find($values['approverIds'][$index]), 'sanctum');
            $this->postJson(self::API.'/'.$item.'/approve', ['step' => $step])->assertOk();
        }
        $asset->delete();
        $this->actingAs(User::find($values['approverIds'][2]), 'sanctum');
        $this->postJson(self::API.'/'.$item.'/approve', ['step' => 'general_manager'])->assertConflict();
        $this->getJson(self::API.'/'.$item)->assertOk()
            ->assertJsonPath('data.status', AssetItemRequest::IN_PROGRESS)->assertJsonPath('data.approvals.2.status', 'pending');
        $this->assertDatabaseCount('asset_liability_forms', 0);

        $part = AssetPart::create(['asset_tag' => 'PART-001', 'name' => 'Adapter', 'part_type' => 'Adapter', 'quantity' => 3, 'status' => 'Active']);
        $this->approveItem($reviewer, [...$this->values($employee, $asset), 'assetType' => 'parts', 'assetUuid' => $part->uuid]);
        $form = AssetLiabilityForm::sole();
        $this->actingAs($employee, 'sanctum');
        $url = self::LIABILITY_API.'/'.$form->uuid.'/acknowledge';
        foreach (range(1, 2) as $attempt) {
            $this->postJson($url, ['accepted' => true, 'templateVersion' => $form->template_version])->assertOk();
        }
        $this->assertSame(2, $part->refresh()->quantity);
    }

    public function test_stock_inventory_shows_all_acknowledged_recipients_without_duplicate_or_pending_names(): void
    {
        $employee = $this->employee();
        $employee->update(['name' => 'Alex Recipient']);
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $second = $this->user('second-recipient', User::ROLE_EMPLOYEE);
        $second->update(['name' => 'Blair Recipient']);
        $pending = $this->user('pending-recipient', User::ROLE_EMPLOYEE);
        $admin = $this->user('confirming-admin');
        foreach ([$second, $pending, $admin] as $user) {
            DB::table('account_employees')->insert([
                'user_id' => $user->id, 'employee_id' => 'EMP-'.$user->id,
                'status' => 'Regular', 'signature' => $user->is($admin) ? self::SIGNATURE : null,
            ]);
        }
        $part = AssetPart::create([
            'asset_tag' => 'PART-SHARED', 'name' => 'Adapter', 'part_type' => 'Adapter', 'quantity' => 5, 'status' => 'Active',
        ]);
        $device = $this->asset();
        $device->update(['issued_to' => 'Device Recipient', 'received_by' => 'Device Recipient']);
        AssetPeripheral::create([
            'asset_tag' => 'PER-UNISSUED', 'peripheral_type' => 'Headset', 'quantity' => 1, 'status' => 'Active',
        ]);
        $reviewer = $this->user('reviewer');
        $this->actingAs($reviewer, 'sanctum');
        $this->getJson(self::SEARCH_API.'?search=PART-SHARED')->assertOk()
            ->assertJsonPath('data.0.issuedTo', null)->assertJsonPath('data.0.receivedBy', null);

        foreach ([$employee, $second, $employee] as $recipient) {
            $uuid = $this->approveItem($reviewer, [
                ...$this->values($recipient, $device), 'assetType' => 'parts', 'assetUuid' => $part->uuid,
            ]);
            $form = AssetItemRequest::where('uuid', $uuid)->firstOrFail()->liabilityForm()->firstOrFail();
            $onBehalf = $recipient->is($second);
            $this->actingAs($onBehalf ? $admin : $recipient, 'sanctum');
            $url = self::LIABILITY_API.'/'.$form->uuid.'/'.($onBehalf ? 'acknowledge-on-behalf' : 'acknowledge');
            $payload = ['accepted' => true, 'templateVersion' => $form->template_version, 'note' => 'Received in person.'];
            $this->postJson($url, $payload)->assertOk();
            $this->postJson($url, $payload)->assertOk();
        }
        $this->approveItem($reviewer, [
            ...$this->values($pending, $device), 'assetType' => 'parts', 'assetUuid' => $part->uuid,
        ]);
        $this->actingAs($reviewer, 'sanctum');
        $this->getJson(self::SEARCH_API.'?search=PART-SHARED')->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.issuedTo', 'Alex Recipient, Blair Recipient')
            ->assertJsonPath('data.0.receivedBy', 'Alex Recipient, Blair Recipient')->assertJsonPath('data.0.quantity', 2);
        $this->getJson('/api/asset_inventory/parts')->assertOk()
            ->assertJsonPath('data.0.issuedTo', 'Alex Recipient, Blair Recipient');
        $this->getJson(self::SEARCH_API.'?category=devices')->assertOk()
            ->assertJsonPath('data.0.issuedTo', 'Device Recipient')->assertJsonPath('data.0.receivedBy', 'Device Recipient');
        $this->getJson(self::SEARCH_API.'?category=peripherals')->assertOk()
            ->assertJsonPath('data.0.issuedTo', null)->assertJsonPath('data.0.receivedBy', null)->assertJsonPath('data.0.quantity', 1);
        $this->assertSame(2, $part->refresh()->quantity);
    }

    public function test_peripheral_stock_decrements_once_on_acknowledgment(): void
    {
        $employee = $this->employee();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $peripheral = AssetPeripheral::create([
            'asset_tag' => 'PER-01', 'peripheral_type' => 'Headset', 'brand' => 'Audio Co',
            'model' => 'USB', 'quantity' => 1, 'status' => 'Active',
        ]);
        $values = [...$this->values($employee, $this->asset()), 'assetType' => 'peripherals', 'assetUuid' => $peripheral->uuid];
        $this->approveItem($this->user('reviewer'), $values);
        $form = AssetLiabilityForm::sole();
        $this->assertSame(1, $peripheral->refresh()->quantity);
        $this->actingAs($employee, 'sanctum');
        $url = self::LIABILITY_API.'/'.$form->uuid.'/acknowledge';
        foreach (range(1, 2) as $attempt) {
            $this->postJson($url, ['accepted' => true, 'templateVersion' => $form->template_version])->assertOk();
        }
        $this->assertSame(0, $peripheral->refresh()->quantity);
        $this->actingAs($this->user('reviewer'), 'sanctum');
        $this->getJson(self::SEARCH_API.'?category=peripherals&search=PER-01')->assertOk()
            ->assertJsonPath('data.0.issuedTo', $employee->name)->assertJsonPath('data.0.receivedBy', $employee->name)
            ->assertJsonPath('data.0.quantity', 0);
        $this->getJson(self::PERIPHERAL_API)->assertOk()
            ->assertJsonPath('data.0.issuedTo', $employee->name);
    }

    public function test_liability_references_use_creation_year_and_preserve_sequence_and_legacy_search(): void
    {
        $employee = $this->employee();
        $reviewer = $this->user('reviewer');
        $this->approveItem($reviewer, $this->values($employee, $this->asset()));
        $first = AssetLiabilityForm::sole();
        $first->forceFill(['created_at' => '2025-12-31 10:00:00', 'issue_date' => '2024-01-01'])->save();
        $this->approveItem($reviewer, $this->values($employee, $this->asset('LT-002')));
        $second = AssetLiabilityForm::latest('id')->firstOrFail();
        $second->forceFill(['created_at' => '2026-01-01 10:00:00'])->save();
        $this->actingAs($reviewer, 'sanctum');

        $this->getJson(self::LIABILITY_API.'/'.$first->uuid)->assertOk()->assertJsonPath('data.id', 'LAF-2025-0001');
        $this->getJson(self::LIABILITY_API.'/'.$second->uuid)->assertOk()->assertJsonPath('data.id', 'LAF-2026-0002');
        foreach (['LAF-2025-0001', 'laf-2025-0001', 'LF-0001'] as $term) {
            $this->getJson(self::LIABILITY_API.'?search='.$term)->assertOk()->assertJsonPath('meta.total', 1)
                ->assertJsonPath('data.0.uuid', $first->uuid)->assertJsonPath('data.0.id', 'LAF-2025-0001');
        }
        $this->getJson(self::LIABILITY_API.'?search=LAF-2026-0001')->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_admin_records_paper_form_issuing_assets_and_applying_the_saved_signature(): void
    {
        $employee = $this->employee();
        $admin = $this->user('recorder');
        $asset = $this->asset();
        $unit = AssetSystemUnit::create([
            'asset_tag' => 'SU-001', 'name' => 'Workstation', 'system_type' => 'Desktop', 'status' => 'Available',
        ]);
        $part = AssetPart::create([
            'asset_tag' => 'PART-01', 'name' => 'Adapter', 'part_type' => 'Adapter', 'quantity' => 2, 'status' => 'Working',
        ]);
        $accountId = DB::table('accounts')->insertGetId(['name' => 'Operations']);
        $locationId = DB::table('locations')->insertGetId(['name' => 'Manila']);
        DB::table('account_employees')->where('user_id', $employee->id)->update([
            'account_id' => $accountId, 'location_id' => $locationId, 'started_at' => 'March 15, 2020',
            'status' => 'Resigned', 'signature' => self::SIGNATURE,
        ]);
        $this->actingAs($admin, 'sanctum');
        $profileId = $this->getJson(self::LIABILITY_API.'/paper/employees?search=EMP-100')
            ->assertOk()->assertJsonPath('data.0.employeeNumber', 'EMP-100')
            ->assertJsonPath('data.0.accountProgram', 'Operations')
            ->assertJsonPath('data.0.hireDate', 'March 15, 2020')
            ->assertJsonPath('data.0.location', 'Manila')
            ->assertJsonPath('data.0.hasAccount', true)
            ->assertJsonPath('data.0.hasSignature', true)
            ->assertJsonMissingPath('data.0.signature')->json('data.0.id');
        $form = $this->postJson(self::LIABILITY_API.'/paper', [
            'employeeProfileId' => $profileId,
            'signedDate' => '2025-01-08',
            'issueDate' => '2025-01-06',
            // Older browser builds still send the hire date; it must be ignored, not rejected.
            'hireDate' => 'August 4, 2025',
            'location' => 'Manila',
            'items' => [
                ['assetCategory' => 'devices', 'assetUuid' => $asset->uuid],
                ['assetCategory' => 'system_units', 'assetUuid' => $unit->uuid],
                ['assetCategory' => 'parts', 'assetUuid' => $part->uuid],
            ],
        ])->assertCreated()
            ->assertJsonPath('data.paperSignedDate', '2025-01-08')
            ->assertJsonPath('data.issueDate', '2025-01-06')
            ->assertJsonPath('data.document.hireDate', 'March 15, 2020')
            ->assertJsonPath('data.document.location', 'Manila')
            ->assertJsonPath('data.status', AssetLiabilityForm::ACKNOWLEDGED)
            ->assertJsonPath('data.source', 'paper')
            ->assertJsonPath('data.signature', self::SIGNATURE)
            ->assertJsonPath('data.printedName', $employee->name)
            ->assertJsonPath('data.acknowledgedAt', null)
            ->assertJsonPath('data.hasPaperScan', false)
            ->assertJsonCount(4, 'data.document.items')
            ->assertJsonPath('data.document.items.0.assetCategory', 'devices')
            ->assertJsonPath('data.document.items.0.assetUuid', $asset->uuid)
            ->assertJsonPath('data.document.items.0.assetType', 'Laptop')
            ->assertJsonPath('data.document.items.0.brandModel', 'Dell Latitude')
            ->assertJsonPath('data.document.items.0.assetTag', 'LT-001')
            ->assertJsonPath('data.document.items.1.assetCategory', 'system_units')
            ->assertJsonPath('data.document.items.1.assetUuid', $unit->uuid)
            ->assertJsonPath('data.document.items.1.brandModel', 'Workstation')
            ->assertJsonPath('data.document.items.1.purchaseValue', null)
            ->assertJsonPath('data.document.items.3.assetType', 'ID & Lanyard')
            ->assertJsonPath('data.document.items.3.standardIssue', true)
            ->json('data');
        $this->assertDatabaseHas('asset_liability_forms', [
            'uuid' => $form['uuid'], 'recorded_by' => $admin->id, 'item_request_id' => null, 'acknowledged_by' => null,
        ]);
        $asset->refresh();
        $this->assertSame(['Assigned', $employee->name, $employee->name], [$asset->availability, $asset->issued_to, $asset->received_by]);
        $this->assertSame('Assigned', $unit->refresh()->status);
        $this->assertSame(1, $part->refresh()->quantity);
        $this->assertDatabaseCount('asset_liability_form_assets', 3);
        foreach (['devices' => $asset, 'system_units' => $unit, 'parts' => $part] as $category => $issued) {
            $this->assertDatabaseHas('asset_liability_form_assets', [
                'asset_category' => $category, 'asset_id' => $issued->id,
                'issued_to_user_id' => $employee->id, 'issued_by' => $admin->id,
            ]);
        }
        $this->assertDatabaseCount('asset_item_requests', 0);
        Queue::assertNothingPushed();
        foreach (['SU-001', 'PART-01'] as $tag) {
            $this->getJson(self::SEARCH_API.'?search='.$tag)->assertOk()
                ->assertJsonPath('data.0.issuedTo', $employee->name)->assertJsonPath('data.0.receivedBy', $employee->name);
        }
        $this->getJson('/api/asset_inventory/system_units')->assertOk()
            ->assertJsonPath('data.0.issuedTo', $employee->name);
        $this->getJson('/api/asset_inventory/parts')->assertOk()
            ->assertJsonPath('data.0.issuedTo', $employee->name);
        $this->getJson(self::LIABILITY_API.'?source=paper')->assertOk()->assertJsonPath('data.0.uuid', $form['uuid']);
        $this->getJson(self::LIABILITY_API.'?source=digital')->assertOk()->assertJsonPath('meta.total', 0);
        $this->actingAs($admin, 'web')->get(route('asset-liability-forms.paper.scan', $form['uuid']))->assertNotFound();

        $this->actingAs($employee, 'sanctum')->getJson(self::LIABILITY_API.'/mine')
            ->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.uuid', $form['uuid'])
            ->assertJsonPath('data.0.status', AssetLiabilityForm::ACKNOWLEDGED)
            ->assertJsonMissingPath('data.0.signature')
            ->assertJsonMissingPath('data.0.document');
        $this->getJson(self::LIABILITY_API.'/'.$form['uuid'])->assertOk()
            ->assertJsonPath('data.signature', self::SIGNATURE)
            ->assertJsonPath('data.document.hireDate', 'March 15, 2020');
        $this->withoutMiddleware(HandleInertiaRequests::class);
        $this->actingAs($employee, 'web')->get(route(AssetLiabilityForm::SIGNING_ROUTE, $form['uuid']))->assertOk();

        $otherEmployee = $this->user('other-employee', User::ROLE_EMPLOYEE);
        $this->actingAs($otherEmployee, 'sanctum')->getJson(self::LIABILITY_API.'/mine')
            ->assertOk()->assertJsonCount(0, 'data');
        $this->getJson(self::LIABILITY_API.'/'.$form['uuid'])->assertForbidden();
        $this->actingAs($otherEmployee, 'web')->get(route(AssetLiabilityForm::SIGNING_ROUTE, $form['uuid']))->assertForbidden();
    }

    public function test_paper_form_requires_an_existing_employee_with_an_account_and_saved_signature(): void
    {
        $employee = $this->employee();
        $asset = $this->asset();
        $profileId = DB::table('account_employees')->where('user_id', $employee->id)->value('id');
        $orphanId = DB::table('account_employees')->insertGetId([
            'employee_id' => 'EMP-200', 'status' => 'Regular', 'signature' => self::SIGNATURE,
        ]);
        $this->actingAs($this->user('recorder'), 'sanctum');
        $this->getJson(self::LIABILITY_API.'/paper/employees?search=EMP-200')->assertOk()
            ->assertJsonPath('data.0.hasAccount', false)->assertJsonPath('data.0.hasSignature', true);
        $this->getJson(self::LIABILITY_API.'/paper/employees?search=EMP-100')->assertOk()
            ->assertJsonPath('data.0.hasAccount', true)->assertJsonPath('data.0.hasSignature', false);

        foreach ([
            999999 => 'Employee does not exist in the system.',
            $orphanId => 'Employee account not found. Please verify the employee\'s account before proceeding.',
            $profileId => 'Employee signature not found. Please ensure that the employee has an existing signature on their profile.',
        ] as $id => $message) {
            $this->postJson(self::LIABILITY_API.'/paper', [
                'employeeProfileId' => $id, 'signedDate' => '2025-01-08',
                'items' => [['assetCategory' => 'devices', 'assetUuid' => $asset->uuid]],
            ])->assertUnprocessable()->assertJsonPath('errors.employeeProfileId.0', $message);
        }

        $this->assertDatabaseCount('asset_liability_forms', 0);
        $this->assertSame('Available', $asset->refresh()->availability);
    }

    public function test_available_imported_laptop_can_be_issued_once_after_account_is_cleared(): void
    {
        $employee = $this->employee();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $profile = DB::table('account_employees')->where('user_id', $employee->id)->value('id');
        $part = AssetPart::create(['asset_tag' => 'SCLAP01', 'part_type' => 'Laptop', 'name' => 'Laptop',
            'quantity' => 1, 'status' => 'Working', 'account' => 'Admin']);
        $source = json_encode(['status' => 'Good', 'account' => 'Admin', 'availability' => 'Assigned']);
        $part->forceFill(['import_hold' => true, 'import_source' => $source])->save();
        $this->actingAs($this->user('recorder'), 'sanctum');
        $issue = fn () => $this->postJson(self::LIABILITY_API.'/paper', [
            'employeeProfileId' => $profile, 'signedDate' => '2025-01-08',
            'items' => [['assetCategory' => 'parts', 'assetUuid' => $part->uuid]],
        ]);
        $issue()->assertUnprocessable()->assertJsonValidationErrors('items.0.assetUuid');
        $this->assertFalse(AssetItemRequest::availableAssets('parts')->whereKey($part->id)->exists());
        $part->update(['account' => null]);
        $this->assertTrue(AssetItemRequest::availableAssets('parts')->whereKey($part->id)->exists());
        $issue()->assertCreated();
        $this->assertSame(0, $part->refresh()->quantity);
        $this->assertSame($source, $part->import_source);
        $this->assertFalse(AssetItemRequest::availableAssets('parts')->whereKey($part->id)->exists());
        $issue()->assertUnprocessable();
        // A corrected stock count must not bypass the outstanding liability or return.
        $part->update(['quantity' => 1]);
        $issue()->assertUnprocessable();
        $return = AssetReturn::create([
            'uuid' => (string) \Illuminate\Support\Str::uuid(),
            'asset_liability_form_asset_id' => AssetLiabilityFormAsset::sole()->id,
            'reason' => 'Replacement', 'condition' => 'Good', 'recorded_by' => $employee->id,
            'status' => AssetReturn::PENDING_INSPECTION,
        ]);
        foreach ([AssetReturn::PENDING_INSPECTION, AssetReturn::FOR_DISPOSAL] as $status) {
            $return->update(['status' => $status]);
            $issue()->assertUnprocessable();
            $this->assertFalse(AssetItemRequest::availableAssets('parts')->whereKey($part->id)->exists());
        }
        $this->assertDatabaseCount('asset_liability_forms', 1);
    }

    public function test_paper_form_prevents_duplicate_issuance_and_rolls_back_every_asset(): void
    {
        $employee = $this->employee();
        $other = $this->user('other-recipient', User::ROLE_EMPLOYEE);
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $otherProfileId = DB::table('account_employees')->insertGetId([
            'user_id' => $other->id, 'employee_id' => 'EMP-300', 'status' => 'Regular', 'signature' => self::SIGNATURE,
        ]);
        $profileId = DB::table('account_employees')->where('user_id', $employee->id)->value('id');
        $free = $this->asset('LT-FREE');
        $taken = $this->asset('LT-TAKEN', 'Assigned');
        $taken->update(['issued_to' => 'Someone Else', 'received_by' => 'Someone Else']);
        $untracked = $this->asset('LT-UNTRACKED', 'Assigned');
        $own = $this->asset('LT-OWN', 'Assigned');
        $own->update(['issued_to' => strtoupper($employee->name)]);
        $reserved = $this->asset('LT-RESERVED');
        $unit = AssetSystemUnit::create(['asset_tag' => 'SU-001', 'name' => 'Workstation', 'system_type' => 'Desktop', 'status' => 'Assigned']);
        $peripheral = AssetPeripheral::create(['asset_tag' => 'PER-01', 'peripheral_type' => 'Headset', 'quantity' => 1, 'status' => 'Active']);
        $this->actingAs($this->user('reviewer'), 'sanctum');
        $this->postJson(self::API, $this->values($employee, $reserved))->assertCreated();
        $record = fn (int $profile, array ...$items) => $this->postJson(self::LIABILITY_API.'/paper', [
            'employeeProfileId' => $profile, 'signedDate' => '2025-01-08',
            'items' => array_map(fn (array $item) => ['assetCategory' => $item[0], 'assetUuid' => $item[1]->uuid], $items),
        ]);

        $historical = AssetSystemUnit::create(['name' => 'Account PC', 'system_type' => 'Desktop', 'status' => 'Available']);
        $historical->forceFill(['import_hold' => true])->save();
        $damaged = AssetPeripheral::create(['peripheral_type' => 'Mouse', 'quantity' => 1, 'status' => 'Defective']);
        $record($profileId, ['system_units', $historical])->assertUnprocessable()->assertJsonValidationErrors('items.0.assetUuid');
        $record($profileId, ['peripherals', $damaged])->assertUnprocessable()->assertJsonValidationErrors('items.0.assetUuid');
        $this->assertSame(1, $damaged->refresh()->quantity);
        $record($profileId, ['devices', $free], ['devices', $taken])->assertUnprocessable()
            ->assertJsonPath('errors', ['items.1.assetUuid' => ['LT-TAKEN is already issued to Someone Else. Return or reassign it in inventory before recording this form.']]);
        $this->assertSame('Available', $free->refresh()->availability);
        $record($profileId, ['devices', $reserved])->assertUnprocessable()->assertJsonValidationErrors('items.0.assetUuid');
        $this->assertDatabaseCount('asset_liability_forms', 0);
        $this->assertDatabaseCount('asset_liability_form_assets', 0);

        $record($profileId, ['devices', $untracked], ['devices', $own], ['system_units', $unit], ['peripherals', $peripheral])
            ->assertCreated()->assertJsonPath('data.id', 'LAF-'.now()->year.'-0001');
        $this->assertSame($employee->name, $untracked->refresh()->issued_to);
        $this->assertSame($employee->name, $own->refresh()->issued_to);
        $this->assertSame(0, $peripheral->refresh()->quantity);

        $record($profileId, ['devices', $untracked])->assertUnprocessable()->assertJsonValidationErrors([
            'items.0.assetUuid' => 'LT-UNTRACKED is already recorded for this employee on LAF-'.now()->year.'-0001.',
        ]);
        $record($profileId, ['peripherals', $peripheral])->assertUnprocessable()->assertJsonValidationErrors([
            'items.0.assetUuid' => 'PER-01 has no stock available to issue.',
        ]);
        $record($otherProfileId, ['system_units', $unit])->assertUnprocessable()->assertJsonValidationErrors([
            'items.0.assetUuid' => 'SU-001 is already issued to '.$employee->name.'.',
        ]);
        $this->assertDatabaseCount('asset_liability_forms', 1);

        $unit->update(['status' => 'Available']);
        $record($otherProfileId, ['system_units', $unit])->assertCreated();
        $this->assertSame('Assigned', $unit->refresh()->status);
        $this->getJson(self::SEARCH_API.'?search=SU-001')->assertOk()->assertJsonPath('data.0.issuedTo', $other->name);
    }

    public function test_paper_form_rejects_unknown_or_duplicate_inventory_assets(): void
    {
        $employee = $this->employee();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $admin = $this->user('paper-validation-recorder');
        $asset = $this->asset();
        $profileId = DB::table('account_employees')->where('user_id', $employee->id)->value('id');
        $values = [
            'employeeProfileId' => $profileId,
            'signedDate' => '2025-01-08',
            'items' => [['assetCategory' => 'devices', 'assetUuid' => $asset->uuid]],
        ];
        $this->actingAs($admin, 'sanctum');

        $this->postJson(self::LIABILITY_API.'/paper', [
            ...$values,
            'items' => [['assetCategory' => 'devices', 'assetUuid' => (string) Str::uuid()]],
        ])->assertUnprocessable()->assertJsonValidationErrors('items.0.assetUuid');

        $this->postJson(self::LIABILITY_API.'/paper', [
            ...$values,
            'items' => [$values['items'][0], $values['items'][0]],
        ])->assertUnprocessable()->assertJsonValidationErrors('items.1.assetUuid');

        $this->assertDatabaseCount('asset_liability_forms', 0);
    }

    public function test_original_scan_is_private_and_uploads_are_validated(): void
    {
        $this->travelTo(now()->setDate(2026, 12, 2));
        Storage::fake('liability_paper_scans');
        $employee = $this->employee();
        DB::table('account_employees')->where('user_id', $employee->id)->update(['signature' => self::SIGNATURE]);
        $admin = $this->user('recorder');
        $profileId = DB::table('account_employees')->where('user_id', $employee->id)->value('id');
        $asset = $this->asset();
        $values = [
            'employeeProfileId' => $profileId, 'signedDate' => '2025-01-08',
            'items' => [['assetCategory' => 'devices', 'assetUuid' => $asset->uuid]],
        ];
        $this->actingAs($employee, 'sanctum');
        $this->postJson(self::LIABILITY_API.'/paper', $values)->assertForbidden();
        $this->getJson(self::LIABILITY_API.'/paper/employees?search=EMP')->assertForbidden();
        $this->actingAs($admin, 'sanctum');
        $this->postJson(self::LIABILITY_API.'/paper', [...$values, 'signedDate' => '2999-01-01'])
            ->assertUnprocessable()->assertJsonValidationErrors('signedDate');
        $this->postJson(self::LIABILITY_API.'/paper', [...$values, 'issueDate' => '2025-01-09'])
            ->assertUnprocessable()->assertJsonValidationErrors('issueDate');
        $this->postJson(self::LIABILITY_API.'/paper', [...$values, 'location' => 'Unregistered Site'])
            ->assertUnprocessable()->assertJsonPath('errors.location.0', 'Select a location from the list.');
        $invalid = UploadedFile::fake()->createWithContent('bad.pdf', 'not a scan');
        $this->postJson(self::LIABILITY_API.'/paper', [...$values,
            'scan' => new UploadedFile($invalid->getPathname(), 'bad.pdf', 'application/pdf', null, true),
        ])
            ->assertUnprocessable()->assertJsonValidationErrors('scan');
        $this->assertDatabaseCount('asset_liability_forms', 0);

        $contents = base64_decode(explode(',', self::SIGNATURE)[1], true);
        $uuid = $this->post(self::LIABILITY_API.'/paper', [...$values, 'scan' => UploadedFile::fake()->createWithContent('original.png', $contents)], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('data.hasPaperScan', true)->assertJsonPath('data.id', 'LAF-2026-0001')
            ->assertJsonMissingPath('data.paper_scan_path')->json('data.uuid');
        $url = route('asset-liability-forms.paper.scan', $uuid);
        $this->actingAs($employee, 'sanctum')->getJson(self::LIABILITY_API.'/'.$uuid)->assertOk()
            ->assertJsonPath('data.signature', self::SIGNATURE);
        $this->withoutMiddleware(HandleInertiaRequests::class);
        $this->actingAs($employee, 'web')->getJson($url)->assertForbidden();
        $download = $this->actingAs($admin, 'web')->get($url)->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Content-Type', 'application/octet-stream')->assertDownload('LAF-2026-0001-paper-scan.png');
        $this->assertSame($contents, $download->streamedContent());
    }

    private function approveItem(User $reviewer, array $values): string
    {
        $this->actingAs($reviewer, 'sanctum');
        $uuid = $this->postJson(self::API, $values)->assertCreated()->json('data.uuid');
        foreach (array_values(array_keys(config('item_request.steps'))) as $index => $step) {
            $this->actingAs(User::find($values['approverIds'][$index]), 'sanctum');
            $this->postJson(self::API.'/'.$uuid.'/approve', ['step' => $step])->assertOk();
        }

        return $uuid;
    }

    private function user(string $name, int $role = User::ROLE_ADMIN): User
    {
        $email = $name.'@example.test';
        $existing = User::where('email', $email)->first();
        if ($existing) return $existing;
        $user = new User([
            'name' => ucfirst($name), 'email' => $name.'@example.test', 'role' => $role, 'password' => 'password',
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();

        return $user;
    }

    private function employee(): User
    {
        $employee = $this->user('employee', User::ROLE_EMPLOYEE);
        $department = DB::table('departments')->insertGetId(['name' => 'Operations']);
        DB::table('account_employees')->insert([
            'user_id' => $employee->id, 'department_id' => $department, 'employee_id' => 'EMP-100', 'status' => 'Regular',
        ]);

        return $employee;
    }

    private function asset(string $tag = 'LT-001', string $availability = 'Available'): AssetDevice
    {
        return AssetDevice::create([
            'asset_tag' => $tag, 'device_type' => 'Laptop', 'brand' => 'Dell', 'model' => 'Latitude',
            'status' => 'Working', 'availability' => $availability,
        ]);
    }

    private function values(User $employee, AssetDevice $asset): array
    {
        $approverIds = [];
        foreach (['reviewer', 'item-step-two', 'item-step-three'] as $name) {
            $approver = $this->user($name);
            DB::table('account_employees')->updateOrInsert(
                ['user_id' => $approver->id],
                ['eogs_email' => $name === 'reviewer'
                    ? 'reviewer.eogs@example.test' : $name.'.eogs@example.test'],
            );
            $approverIds[] = $approver->id;
        }
        return [
            'assetType' => 'devices', 'assetUuid' => $asset->uuid, 'assigneeId' => $employee->id,
            'requestType' => 'New Assignment', 'priority' => 'Normal', 'justification' => 'New employee equipment.',
            'approverIds' => $approverIds,
        ];
    }
}
