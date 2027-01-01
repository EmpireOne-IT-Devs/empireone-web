<?php

namespace App\Services;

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
use Generator;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AssetReportService
{
    private const CHUNK = 500;
    private const FORMAT_LIMITS = ['xlsx' => 50000, 'pdf' => 2000];

    // Keys are stored on saved reports, so only the labels may be renamed.
    public const TYPES = [
        'devices' => [
            'label' => 'Devices', 'model' => AssetDevice::class, 'location' => true,
            'statuses' => ['New', 'Working', 'Defective', 'For Repair'],
        ],
        'system_units' => [
            'label' => 'System Units', 'model' => AssetSystemUnit::class, 'location' => true,
            'statuses' => AssetSystemUnit::STATUSES,
        ],
        'monitors' => [
            'label' => 'Monitors', 'model' => AssetMonitor::class, 'location' => true,
            'statuses' => ['Deployed', 'Available', 'Out of Service', 'For Repair'],
        ],
        'peripherals' => [
            'label' => 'Peripherals', 'model' => AssetPeripheral::class, 'location' => true,
            'statuses' => ['Active', 'Inactive', 'Retired'],
        ],
        'parts' => [
            'label' => 'Parts and Accessories', 'model' => AssetPart::class, 'location' => true,
            'statuses' => ['Working', 'New', 'Defective', 'For Repair'],
        ],
        'other_assets' => [
            'label' => 'Other Assets', 'model' => AssetOtherAsset::class, 'location' => true,
            'statuses' => ['Available', 'Assigned', 'In Maintenance', 'Retired'],
        ],
        'device_returns' => [
            'label' => 'Device Returns', 'model' => AssetReturn::class, 'location' => false,
            'statuses' => AssetReturn::STATUSES,
        ],
        'purchase_requests' => [
            'label' => 'Purchase Requests', 'model' => AssetPurchaseRequest::class, 'location' => false,
            'statuses' => [
                AssetPurchaseRequest::PENDING, AssetPurchaseRequest::IN_PROGRESS,
                AssetPurchaseRequest::APPROVED, AssetPurchaseRequest::REJECTED,
            ],
        ],
        'item_requests' => [
            'label' => 'Asset Requests', 'model' => AssetItemRequest::class, 'location' => false,
            'statuses' => AssetItemRequest::STATUSES,
        ],
        'liability_forms' => [
            'label' => 'Liability Forms', 'model' => AssetLiabilityForm::class, 'location' => false,
            'statuses' => AssetLiabilityForm::STATUSES,
        ],
    ];

    public function summary(): array
    {
        $this->assertReady();
        $generated = AssetSavedReport::query()
            ->selectRaw('report_type, MAX(last_generated_at) as generated_at')
            ->groupBy('report_type')->pluck('generated_at', 'report_type');

        return array_map(fn (string $key, array $type) => [
            'key' => $key,
            'count' => $type['model']::query()->count(),
            'lastGeneratedAt' => isset($generated[$key]) ? Carbon::parse($generated[$key])->toISOString() : null,
            'statuses' => $this->statuses($key),
            'supportsLocation' => $type['location'],
        ], array_keys(self::TYPES), self::TYPES);
    }

    // Imported records can carry statuses outside the form lists, so stored values are offered too.
    public function statuses(string $type): array
    {
        $stored = self::TYPES[$type]['model']::query()
            ->whereNotNull('status')->where('status', '<>', '')
            ->distinct()->orderBy('status')->pluck('status')->all();

        return array_values(array_unique([...self::TYPES[$type]['statuses'], ...$stored]));
    }

    public function assertExportable(string $type, array $filters, bool $includeCount = false): ?int
    {
        $this->assertReady();
        $query = $this->query($type, $filters);
        if ($includeCount) {
            $count = $query->count();
            if ($count === 0) {
                throw ValidationException::withMessages([
                    'filters' => 'No records match these filters. Change the filters and try again.',
                ]);
            }

            return $count;
        }

        if (! $query->exists()) {
            throw ValidationException::withMessages([
                'filters' => 'No records match these filters. Change the filters and try again.',
            ]);
        }

        return null;
    }

    /** Yields the header row, then one row per matching record. */
    public function export(string $type, array $filters): Generator
    {
        yield $this->columnHeadings($type);

        foreach ($this->exportRows($type, $filters, true) as $row) {
            yield $row;
        }
    }

    public function assertWithinFormatLimit(string $format, int $count): void
    {
        $limit = self::FORMAT_LIMITS[$format] ?? null;
        if ($limit !== null && $count > $limit) {
            throw ValidationException::withMessages([
                'format' => sprintf(
                    'This report matches %s records. Choose CSV or narrow the filters; %s supports up to %s records.',
                    number_format($count),
                    strtoupper($format),
                    number_format($limit),
                ),
            ]);
        }
    }

    public function columnHeadings(string $type): array
    {
        return array_keys($this->columns($type));
    }

    /** Yields display values in column order, without buffering the full report. */
    public function exportRows(string $type, array $filters, bool $escape = false): Generator
    {
        $columns = $this->columns($type);

        foreach ($this->query($type, $filters)->orderBy('id')->lazyById(self::CHUNK) as $record) {
            yield $this->values($columns, $record, $escape);
        }
    }

    private function values(array $columns, Model $record, bool $escape): array
    {
        return array_map(function ($column) use ($record, $escape) {
            $value = is_string($column) ? $record->{$column} : $column($record);

            return $escape ? $this->cell($value) : (string) ($value ?? '');
        }, array_values($columns));
    }

    public function saved(int $perPage): LengthAwarePaginator
    {
        $this->assertReady();
        $reports = AssetSavedReport::query()->with('user:id,name')
            ->latest('last_generated_at')->latest('id')->paginate($perPage);

        $locationIds = $reports->getCollection()
            ->map(fn (AssetSavedReport $report) => $report->filters['location'] ?? null)
            ->filter(fn ($id) => is_int($id) || ctype_digit((string) $id))->unique()->values();
        $locations = $locationIds->isEmpty() ? collect() : Location::whereIn('id', $locationIds)->pluck('name', 'id');

        $reports->getCollection()->each(function (AssetSavedReport $report) use ($locations) {
            $location = $report->filters['location'] ?? null;
            $report->location_name = match (true) {
                $location === null => null,
                $location === 'unassigned' => 'Unassigned',
                default => $locations[$location] ?? 'Removed location',
            };
        });

        return $reports;
    }

    /** Headings plus one page of display values (not formula-escaped) for the preview. */
    public function preview(AssetSavedReport $report, int $perPage): array
    {
        $columns = $this->columns($report->report_type);
        $rows = $this->query($report->report_type, $report->filters ?? [])->orderBy('id')->paginate($perPage);
        $rows->setCollection($rows->getCollection()->map(fn (Model $record) => $this->values($columns, $record, false)));

        return ['columns' => array_keys($columns), 'rows' => $rows];
    }

    public function regenerated(AssetSavedReport $report): void
    {
        $report->forceFill(['last_generated_at' => now()])->save();
    }

    public function record(User $user, string $type, array $filters, string $format, ?string $name): AssetSavedReport
    {
        $now = now();
        $name = trim((string) $name);

        return AssetSavedReport::create([
            'uuid' => (string) Str::uuid(),
            'name' => $name !== '' ? $name : self::TYPES[$type]['label'].' — '.$now->format('M j, Y'),
            'report_type' => $type,
            'filters' => $filters,
            'format' => $format,
            'user_id' => $user->getKey(),
            'last_generated_at' => $now,
        ]);
    }

    private function query(string $type, array $filters): Builder
    {
        $definition = self::TYPES[$type];
        $query = $definition['model']::query();

        if ($type === 'device_returns') {
            $query->with('issuance.form:id,employee_name');
        }
        if ($type === 'liability_forms') {
            // Signatures and the stored document are never needed for a report row.
            $query->select([
                'id', 'employee_name', 'employee_number', 'asset_tag', 'source', 'status',
                'issue_date', 'acknowledged_at', 'created_at',
            ]);
        }
        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if ($definition['location'] && isset($filters['location'])) {
            $filters['location'] === 'unassigned'
                ? $query->whereNull('location_id')
                : $query->where('location_id', $filters['location']);
        }
        if (isset($filters['date_from'])) {
            $query->where('created_at', '>=', Carbon::createFromFormat('Y-m-d', $filters['date_from'])->startOfDay());
        }
        if (isset($filters['date_to'])) {
            $query->where('created_at', '<=', Carbon::createFromFormat('Y-m-d', $filters['date_to'])->endOfDay());
        }

        return $query;
    }

    /** Column heading => attribute name, or a closure that reads the value from the record. */
    private function columns(string $type): array
    {
        $day = fn (string $attribute) => fn (Model $record) => $record->{$attribute}?->toDateString();
        $site = fn (Model $asset) => $asset->assetSite?->name;
        $location = fn (Model $asset) => $asset->assetLocation?->name ?: $asset->location;
        $placement = ['Site' => $site, 'Location' => $location, 'Date Added' => $day('created_at')];
        $purchase = ['Price' => 'price', 'Purchase Date' => $day('purchase_date')];

        return match ($type) {
            'devices' => [
                'Asset Tag' => 'asset_tag', 'Serial Number' => 'serial_number', 'Device Type' => 'device_type',
                'Brand' => 'brand', 'Model' => 'model', 'Status' => 'status', 'Availability' => 'availability',
                'Condition' => 'condition', ...$purchase, 'Issued To' => 'issued_to', ...$placement,
            ],
            'system_units' => [
                'Asset Tag' => 'asset_tag', 'Serial Number' => 'serial_number', 'Name' => 'name',
                'Type' => 'system_type', 'CPU' => 'cpu', 'RAM' => 'ram', 'Storage' => 'storage', 'OS' => 'os',
                'Status' => 'status', 'Condition' => 'condition', ...$purchase, 'Station' => 'station', ...$placement,
            ],
            'monitors' => [
                'Asset Tag' => 'asset_tag', 'Serial Number' => 'serial_number', 'Brand' => 'brand', 'Model' => 'model',
                'Screen Size' => 'screen_size', 'Resolution' => 'resolution', 'Monitor Type' => 'monitor_type',
                'Status' => 'status', 'Availability' => 'availability', 'Condition' => 'condition',
                ...$purchase, 'Issued To' => 'issued_to', ...$placement,
            ],
            'peripherals' => [
                'Asset Tag' => 'asset_tag', 'Serial Number' => 'serial_number', 'Peripheral Type' => 'peripheral_type',
                'Brand' => 'brand', 'Model' => 'model', 'Description' => 'description', 'Quantity' => 'quantity',
                'Low Stock Threshold' => 'low_stock_threshold', 'Status' => 'status', 'Condition' => 'condition',
                ...$purchase, ...$placement,
            ],
            'parts' => [
                'Asset Tag' => 'asset_tag', 'Serial Number' => 'serial_number', 'Name' => 'name', 'Brand' => 'brand',
                'Part Type' => 'part_type', 'Quantity' => 'quantity', 'Low Stock Threshold' => 'low_stock_threshold',
                'Status' => 'status', 'Condition' => 'condition', ...$purchase, ...$placement,
            ],
            'other_assets' => [
                'Asset Tag' => 'asset_tag', 'Serial Number' => 'serial_number', 'Name' => 'name',
                'Category' => 'category', 'Status' => 'status', 'Condition' => 'condition',
                ...$purchase, 'Assigned To' => 'assigned_to', ...$placement,
            ],
            'device_returns' => [
                'Asset Tag' => fn (AssetReturn $return) => $return->issuance?->asset_tag,
                'Category' => fn (AssetReturn $return) => self::TYPES[$return->issuance?->asset_category]['label']
                    ?? $return->issuance?->asset_category,
                'Employee' => fn (AssetReturn $return) => $return->issuance?->form?->employee_name,
                'Reason' => 'reason', 'Condition' => 'condition', 'Status' => 'status',
                'Date Recorded' => $day('created_at'), 'Date Inspected' => $day('inspected_at'),
            ],
            'purchase_requests' => [
                'Request ID' => fn (AssetPurchaseRequest $request) => $request->reference(),
                'Requester' => 'requester_name', 'Department' => 'department', 'Item' => 'item_name',
                'Category' => 'category', 'Priority' => 'priority', 'Quantity' => 'quantity',
                'Unit Price' => 'unit_price', 'Supplier' => 'supplier', 'Status' => 'status',
                'Date Requested' => $day('created_at'),
            ],
            'item_requests' => [
                'Request ID' => 'item_request_id', 'Requester' => 'requester_name', 'Assignee' => 'assignee_name',
                'Department' => 'department', 'Asset' => 'asset_name', 'Asset Tag' => 'asset_tag',
                'Request Type' => 'request_type', 'Priority' => 'priority', 'Status' => 'status',
                'Date Requested' => $day('created_at'),
            ],
            'liability_forms' => [
                'Reference' => fn (AssetLiabilityForm $form) => $form->created_at ? $form->reference() : null,
                'Employee' => 'employee_name', 'Employee Number' => 'employee_number', 'Asset Tag' => 'asset_tag',
                'Source' => fn (AssetLiabilityForm $form) => ucfirst((string) $form->source),
                'Status' => 'status', 'Issue Date' => $day('issue_date'), 'Date Acknowledged' => $day('acknowledged_at'),
            ],
        };
    }

    // Prefix formula-like values so spreadsheet apps don't execute them.
    private function cell(mixed $value): string
    {
        $value = (string) ($value ?? '');

        return preg_match('/^[\s\x00-\x1F]*[=+\-@]/u', $value) === 1 ? "'".$value : $value;
    }

    private function assertReady(): void
    {
        $model = new AssetSavedReport;
        abort_unless($model->getConnection()->getSchemaBuilder()->hasTable($model->getTable()), 409,
            'Reports are unavailable until the report database update is applied. Ask your administrator to run the pending migrations, then reload.');
    }
}
