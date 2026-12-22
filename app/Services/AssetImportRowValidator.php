<?php

namespace App\Services;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetSystemUnit;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class AssetImportRowValidator
{
    private const MAX_EXCEL_ROW = 1048576;

    private const FIELDS = [
        'devices' => [
            'asset_tag', 'serial_number', 'device_type', 'brand', 'model', 'status',
            'availability', 'condition', 'nature', 'price', 'purchase_date', 'account',
            'issued_to', 'received_by', 'site', 'notes',
        ],
        'monitors' => [
            'asset_tag', 'serial_number', 'brand', 'model', 'screen_size', 'resolution',
            'monitor_type', 'status', 'availability', 'condition', 'nature', 'price',
            'purchase_date', 'account', 'issued_to', 'received_by', 'notes',
        ],
        'parts' => [
            'asset_tag', 'serial_number', 'name', 'brand', 'part_type', 'quantity',
            'low_stock_threshold', 'status', 'condition', 'nature', 'price',
            'purchase_date', 'account', 'notes',
        ],
        'peripherals' => [
            'asset_tag', 'serial_number', 'peripheral_type', 'brand', 'model',
            'description', 'quantity', 'low_stock_threshold', 'status', 'condition',
            'price', 'purchase_date', 'account', 'notes',
        ],
        'other_assets' => [
            'asset_tag', 'serial_number', 'name', 'category', 'details', 'status',
            'condition', 'nature', 'price', 'purchase_date', 'account', 'notes',
        ],
        'system_units' => [
            'asset_tag', 'serial_number', 'name', 'system_type', 'cpu', 'ram',
            'storage', 'os', 'status', 'condition', 'nature', 'purchase_date',
            'account', 'station',
        ],
    ];

    /**
     * Validate normalized row data. The source row is retained only as report metadata.
     *
     * @return array{category: string, sourceRow: int, attributes: array, errors: array, review: ?string}
     */
    public function inspect(string $modelClass, array $row, int $fallbackRow): array
    {
        $category = AssetInventorySearch::categoryForModel($modelClass);
        [$sourceRow, $sourceRowError] = $this->sourceRowInfo($row['sourceRow'] ?? null, $fallbackRow);
        $submittedAssignment = filled($row['assigned_to'] ?? null);
        unset($row['sourceRow']);

        if ($category === null || ! isset(self::FIELDS[$category])) {
            return [
                'category' => 'unknown',
                'sourceRow' => $sourceRow,
                'attributes' => [],
                'errors' => ['Unsupported asset category.'],
                'review' => null,
            ];
        }

        $attributes = Arr::only($row, self::FIELDS[$category]);
        foreach (['asset_tag', 'serial_number'] as $identifier) {
            $raw = $attributes[$identifier] ?? null;
            $value = is_scalar($raw) ? trim((string) $raw) : '';
            $attributes[$identifier] = $value === '' ? null : $value;
        }

        $rules = $this->rules($category);
        $messages = [];

        if ($attributes['asset_tag'] === null && $attributes['serial_number'] === null) {
            $messages[] = 'Asset tag or serial number is required';
        }

        $validator = Validator::make($attributes, $rules);
        if ($validator->fails()) {
            array_push($messages, ...$validator->errors()->all());
        }
        if ($sourceRowError !== null) {
            $messages[] = $sourceRowError;
        }

        $review = $this->reviewReason($category, $attributes, $submittedAssignment);

        return [
            'category' => $category,
            'sourceRow' => $sourceRow,
            'attributes' => $attributes,
            'errors' => array_values(array_unique($messages)),
            'review' => $review,
        ];
    }

    /**
     * @return array{0: int, 1: string|null}
     */
    public function sourceRowInfo(mixed $value, int $fallbackRow): array
    {
        if ($value === null || $value === '') {
            return [$fallbackRow, null];
        }

        if (! $this->validSourceRow($value)) {
            return [$fallbackRow, 'Excel row number must be an integer from 2 to 1048576.'];
        }

        return [(int) $value, null];
    }

    private function rules(string $category): array
    {
        $shared = [
            'asset_tag' => ['nullable', 'string', 'max:100'],
            'serial_number' => ['nullable', 'string', 'max:100'],
            'condition' => ['nullable', Rule::in(['Brandnew', 'Second Hand'])],
            'nature' => ['nullable', Rule::in(['Dedicated', 'Shared'])],
            'price' => ['nullable', 'numeric', 'min:0'],
            'purchase_date' => ['nullable', 'date'],
            'account' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];

        return match ($category) {
            'devices' => [
                ...$shared,
                'device_type' => ['required', Rule::in(['Laptop', 'MAC', 'Desktop', 'Mobile', 'Tablet'])],
                'brand' => ['required', 'string', 'max:100'],
                'model' => ['nullable', 'string', 'max:150'],
                'status' => ['required', Rule::in(['New', 'Working', 'Defective', 'For Repair', 'Assigned'])],
                'availability' => ['required', Rule::in(['Available', 'Assigned', 'Unavailable'])],
                'issued_to' => ['nullable', 'string', 'max:150'],
                'received_by' => ['nullable', 'string', 'max:150'],
                'site' => ['nullable', 'string', 'max:150'],
            ],
            'monitors' => [
                ...$shared,
                'brand' => ['required', 'string', 'max:100'],
                'model' => ['nullable', 'string', 'max:150'],
                'screen_size' => ['nullable', 'string', 'max:50'],
                'resolution' => ['nullable', 'string', 'max:50'],
                'monitor_type' => ['nullable', 'string', 'max:100'],
                'status' => ['required', Rule::in(['Deployed', 'Available', 'Out of Service', 'For Repair', 'Assigned'])],
                'availability' => ['required', Rule::in(['Available', 'Assigned', 'Unavailable'])],
                'issued_to' => ['nullable', 'string', 'max:150'],
                'received_by' => ['nullable', 'string', 'max:150'],
            ],
            'parts' => [
                ...$shared,
                'name' => ['required', 'string', 'max:150'],
                'brand' => ['nullable', 'string', 'max:100'],
                'part_type' => ['required', 'string', 'max:100'],
                'quantity' => ['required', 'integer', 'min:0'],
                'low_stock_threshold' => ['nullable', 'integer', 'min:0'],
                'status' => ['required', Rule::in(['Working', 'New', 'Defective', 'For Repair'])],
            ],
            'peripherals' => [
                ...$shared,
                'peripheral_type' => ['required', 'string', 'max:100'],
                'brand' => ['nullable', 'string', 'max:100'],
                'model' => ['nullable', 'string', 'max:150'],
                'description' => ['nullable', 'string', 'max:2000'],
                'quantity' => ['required', 'integer', 'min:0'],
                'low_stock_threshold' => ['nullable', 'integer', 'min:0'],
                'status' => ['required', Rule::in(['Active', 'Inactive', 'Retired', 'Defective', 'For Repair'])],
            ],
            'other_assets' => [
                ...$shared,
                'name' => ['required', 'string', 'max:150'],
                'category' => ['required', 'string', 'max:100'],
                'details' => ['nullable', 'string', 'max:2000'],
                'status' => ['required', Rule::in(['Available', 'Assigned', 'In Maintenance', 'Retired'])],
                'assigned_to' => ['nullable', 'string', 'max:150'],
            ],
            'system_units' => [
                ...$shared,
                'name' => ['required', 'string', 'min:2', 'max:150'],
                'system_type' => ['required', Rule::in(AssetSystemUnit::TYPES)],
                'cpu' => ['nullable', 'string', 'max:150'],
                'ram' => ['nullable', 'string', 'max:150'],
                'storage' => ['nullable', 'string', 'max:150'],
                'os' => ['nullable', 'string', 'max:150'],
                'status' => ['required', Rule::in(AssetSystemUnit::STATUSES)],
                'station' => ['nullable', 'string', 'max:100'],
            ],
        };
    }

    private function reviewReason(string $category, array $attributes, bool $submittedAssignment): ?string
    {
        if (in_array($category, ['system_units', 'devices', 'monitors', 'other_assets'], true)) {
            $account = $attributes['account'] ?? null;
            $registrationOnly = in_array($category, ['monitors', 'devices'], true)
                && ($attributes['availability'] ?? null) === 'Unavailable'
                && is_string($account) && filled($account)
                && ! $submittedAssignment;
            if (! $registrationOnly && strtolower(is_scalar($account) ? trim((string) $account) : '') !== 'stock') {
                return 'Non-stock assets need manual review and valid assignment documentation.';
            }
        }

        if ($category === 'system_units' && ($attributes['status'] ?? null) === 'Assigned') {
            return 'Assigned System Units need valid assignment documentation; no assignment was created.';
        }

        if ($category === 'monitors' && ($attributes['status'] ?? null) === 'Deployed') {
            return 'Deployed monitors need valid assignment documentation; no assignment was created.';
        }

        if (in_array($category, ['devices', 'monitors'], true)
            && ($submittedAssignment
                || ($attributes['status'] ?? null) === 'Assigned'
                || ($attributes['availability'] ?? null) === 'Assigned'
                || filled($attributes['issued_to'] ?? null)
                || filled($attributes['received_by'] ?? null))) {
            return 'Assigned assets need valid assignment documentation; no assignment was created.';
        }

        if (in_array($category, ['devices', 'monitors'], true)
            && in_array($attributes['status'] ?? null, ['Defective', 'Out of Service', 'For Repair'], true)
            && ($attributes['availability'] ?? null) !== 'Unavailable') {
            return 'Damaged and repair assets must be unavailable.';
        }

        if ($category === 'other_assets'
            && (($attributes['status'] ?? null) === 'Assigned' || $submittedAssignment)) {
            return 'Assigned assets need valid assignment documentation; no assignment was created.';
        }

        if ($category === 'peripherals'
            && in_array($attributes['status'] ?? null, ['Defective', 'For Repair'], true)) {
            return 'Defective or repair stock needs manual review and was not imported as issuable.';
        }

        if ($category === 'parts'
            && in_array($attributes['status'] ?? null, ['Defective', 'For Repair'], true)) {
            return 'Defective or repair stock needs manual review and was not imported as issuable.';
        }

        return null;
    }

    private function validSourceRow(mixed $value): bool
    {
        if (! is_int($value) && !(is_string($value) && ctype_digit($value))) {
            return false;
        }

        return (int) $value >= 2 && (int) $value <= self::MAX_EXCEL_ROW;
    }
}
