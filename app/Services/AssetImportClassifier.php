<?php

namespace App\Services;

use Illuminate\Support\Carbon;

/**
 * Deterministic routing + normalization for asset inventory imports.
 * Maps a raw Excel row to a target module and a normalized payload.
 */
class AssetImportClassifier
{
    public const SERVICEABLE_STOCK_STATUSES = ['stock', 'in stock', 'available', 'good', 'working', 'active', 'new'];

    // Unit value → module key.
    const UNIT_ROUTES = [
        'pc' => 'system_units',
        'desktop' => 'system_units',
        'system unit' => 'system_units',
        'device' => 'devices',
        'tablet' => 'devices',
        'mobile' => 'devices',
        'mac' => 'devices',
        'monitor' => 'monitors',
        'ups' => 'other_assets',
        'cellphone' => 'parts',
        'laptop' => 'parts',
        'mouse' => 'peripherals',
        'keyboard' => 'peripherals',
        'headset' => 'peripherals',
        'yjack' => 'peripherals',
        'y jack' => 'peripherals',
        'webcam' => 'peripherals',
        'web cam' => 'peripherals',
    ];

    const UNIT_ALIASES = [
        'head set' => 'headset',
        'head-phone' => 'headset',
        'head phone' => 'headset',
        'headphones' => 'headset',
        'web-camera' => 'webcam',
        'web camera' => 'webcam',
        'webcam camera' => 'webcam',
        'camera' => 'webcam',
    ];

    const CONDITION_MAP = [
        'brandnew' => 'Brandnew',
        'brand new' => 'Brandnew',
        'second hand' => 'Second Hand',
        'secondhand' => 'Second Hand',
    ];

    const NATURE_MAP = [
        'dedicated' => 'Dedicated',
        'shared' => 'Shared',
    ];

    /**
     * Route a row to a module. Returns module key or null when unknown.
     */
    public function route(array $row): ?string
    {
        $unit = $this->unit($row);
        return self::UNIT_ROUTES[$unit] ?? null;
    }

    public function unit(array $row): string
    {
        $raw = $this->text(
            $row['unit']
                ?? $row['device_type']
                ?? $row['item']
                ?? $row['asset_type']
                ?? $row['type']
                ?? ''
        );
        if ($raw === '') {
            return '';
        }

        $normalized = strtolower(trim(preg_replace('/\s+/', ' ', str_replace(['_', '-'], ' ', $raw))));

        return self::UNIT_ALIASES[$normalized] ?? $normalized;
    }

    public function needsAiAdvisory(array $row, ?string $module, array $errors = []): bool
    {
        if ($module === null || !empty($errors)) {
            return true;
        }

        return $this->tagConflict($row, $module) !== null
            || ($this->isStock($row['account'] ?? $row['remarks'] ?? null)
                && in_array($this->statusKey($row['status'] ?? null), ['assigned', 'deployed'], true));
    }

    public function tagConflict(array $row, string $module): ?string
    {
        if ($module !== 'system_units' || ! preg_match('/(MONITOR|UPS)\d+$/i', $this->text($row['asset_tag'] ?? null), $match)) {
            return null;
        }

        return strtoupper($match[1]) === 'UPS' ? 'UPS' : 'Monitor';
    }

    public function status(?string $value): string
    {
        [$status] = $this->statusForModule('devices', $value);

        return $status ?? '';
    }

    /**
     * @return array{0: string|null, 1: array<int, string>, 2: array<int, string>}
     */
    public function statusForModule(string $module, mixed $value): array
    {
        $key = $this->statusKey($value);
        if ($key === '') {
            return [null, [], ['Status is required']];
        }

        $maps = [
            'devices' => [
                'new' => 'New', 'working' => 'Working', 'good' => 'Working',
                'defective' => 'Defective', 'damage' => 'Defective', 'damaged' => 'Defective',
                'for repair' => 'For Repair', 'repair' => 'For Repair',
                'assigned' => 'Assigned', 'available' => 'Working', 'stock' => 'Working', 'in stock' => 'Working',
            ],
            'parts' => [
                'new' => 'New', 'working' => 'Working', 'good' => 'Working',
                'defective' => 'Defective', 'damage' => 'Defective', 'damaged' => 'Defective',
                'for repair' => 'For Repair', 'repair' => 'For Repair',
                'assigned' => 'Working', 'available' => 'Working', 'stock' => 'Working', 'in stock' => 'Working',
            ],
            'monitors' => [
                'deployed' => 'Deployed', 'available' => 'Available',
                'out of service' => 'Out of Service', 'for repair' => 'For Repair',
                'new' => 'Available', 'working' => 'Available', 'good' => 'Available',
                'defective' => 'Out of Service', 'damage' => 'Out of Service', 'damaged' => 'Out of Service',
                'repair' => 'For Repair', 'assigned' => 'Assigned', 'stock' => 'Available', 'in stock' => 'Available',
            ],
            'peripherals' => [
                'active' => 'Active', 'inactive' => 'Inactive', 'retired' => 'Retired',
                'new' => 'Active', 'working' => 'Active', 'good' => 'Active',
                'defective' => 'Defective', 'damage' => 'Defective', 'damaged' => 'Defective',
                'for repair' => 'For Repair', 'repair' => 'For Repair',
                'assigned' => 'Active', 'available' => 'Active', 'stock' => 'Active', 'in stock' => 'Active',
            ],
            'other_assets' => [
                'available' => 'Available', 'assigned' => 'Assigned',
                'in maintenance' => 'In Maintenance', 'retired' => 'Retired',
                'new' => 'Available', 'working' => 'Available', 'good' => 'Available',
                'defective' => 'In Maintenance', 'damage' => 'In Maintenance', 'damaged' => 'In Maintenance',
                'for repair' => 'In Maintenance', 'repair' => 'In Maintenance',
                'stock' => 'Available', 'in stock' => 'Available',
            ],
            'system_units' => [
                'available' => 'Available', 'assigned' => 'Assigned',
                'maintenance' => 'Maintenance', 'retired' => 'Retired',
                'new' => 'Available', 'working' => 'Available', 'good' => 'Available',
                'defective' => 'Maintenance', 'damage' => 'Maintenance', 'damaged' => 'Maintenance',
                'for repair' => 'Maintenance', 'repair' => 'Maintenance',
                'stock' => 'Available', 'in stock' => 'Available',
            ],
        ];

        $map = $maps[$module] ?? [];
        if (! array_key_exists($key, $map)) {
            return [null, [], ["Status '{$this->text($value)}' is not valid for {$module}."]];
        }

        $warnings = in_array($key, ['assigned', 'available', 'stock', 'in stock'], true)
            ? ["Status '{$value}' describes inventory ownership, not asset condition; mapped to {$map[$key]}."]
            : [];

        return [$map[$key], $warnings, []];
    }

    public function statusKey(mixed $value): string
    {
        return strtolower($this->text($value));
    }

    public function condition(mixed $value): ?string
    {
        $key = strtolower($this->text($value));
        return self::CONDITION_MAP[$key] ?? null;
    }

    public function nature(mixed $value): ?string
    {
        $key = strtolower($this->text($value));
        return self::NATURE_MAP[$key] ?? null;
    }

    public function isStock(mixed $account): bool
    {
        return strtolower($this->text($account)) === 'stock';
    }

    public function stockReference(mixed $account, mixed $status): bool
    {
        $key = $this->statusKey($status);

        return $this->isStock($account)
            || (blank($account) && in_array($key, self::SERVICEABLE_STOCK_STATUSES, true))
            || ($key === 'available' && $this->statusKey($account) === 'available');
    }

    public function historicalAvailabilityHold(mixed $availability): bool
    {
        return in_array($this->statusKey($availability), ['assigned', 'deployed', 'unavailable'], true);
    }

    public function noteHold(array $source): bool
    {
        $notes = $this->text($source['notes'] ?? null).' '.$this->text($source['extra_notes'] ?? null);

        return (bool) preg_match('/\b(damag\w*|defect\w*|broken|faulty|lost|missing|not returned|not working|for repair|released|re-?issued)\b/i', $notes);
    }

    /**
     * Sheets write "None" or "N/A" where a value is missing; treat both as empty.
     */
    public function text(mixed $value): string
    {
        $text = is_scalar($value) ? trim((string) $value) : '';

        return in_array(strtolower($text), ['none', 'n/a'], true) ? '' : $text;
    }

    /**
     * Converts a sheet date (Excel serial number or date text) to Y-m-d.
     * Returns null for empty or non-date values such as "Undetermined".
     */
    public function date($value): ?string
    {
        $text = $this->text($value);
        if ($text === '' || ! preg_match('/\d/', $text)) {
            return null;
        }
        if (is_numeric($text)) {
            // Excel counts days from 1899-12-30.
            $days = (int) $text;

            return $days > 20000 && $days < 80000
                ? Carbon::create(1899, 12, 30)->addDays($days)->toDateString()
                : null;
        }
        try {
            return Carbon::parse($text)->toDateString();
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Build the normalized payload for a module from a raw row.
     * Returns [payload, errors[], warnings[]].
     */
    public function normalize(string $module, array $row): array
    {
        $assetTag = $this->text($row['asset_tag'] ?? '');
        $serial = $this->text($row['serial_number'] ?? $row['sn'] ?? '');
        $serial = $serial === '' ? null : $serial;
        $model = $this->text($row['model'] ?? '') ?: null;
        $brand = $this->text($row['brand'] ?? '') ?: ($model ?? $this->text($row['model_|_brand'] ?? ''));
        [$status, $statusWarnings, $statusErrors] = $this->statusForModule($module, $row['status'] ?? null);
        $condition = $this->condition($row['condition'] ?? null);
        $nature = $this->nature($row['nature'] ?? null);
        $rawAccount = filled($row['account'] ?? null) ? $row['account'] : ($row['remarks'] ?? '');
        $account = is_scalar($rawAccount) ? trim((string) $rawAccount) : '';
        $account = $account === '' ? null : $account;
        $source = [
            'account' => $account,
            'status' => $row['status'] ?? null,
            'brand' => $row['brand'] ?? $row['model_|_brand'] ?? null,
            'model' => $row['model'] ?? null,
            'condition' => $row['condition'] ?? null,
            'nature' => $row['nature'] ?? null,
            'purchase_date' => $row['purchase_date'] ?? $row['date_purchased'] ?? null,
            'availability' => $row['availability'] ?? null,
        ];
        foreach (['notes', 'extra_notes', 'worksheet'] as $field) {
            if (filled($row[$field] ?? null)) {
                $source[$field] = $row[$field];
            }
        }
        if ($hint = $this->tagConflict($row, $module)) {
            $statusWarnings[] = "Tag suggests {$hint}. Importing as System Unit unless corrected.";
        }
        $hasAssignment = $this->text($row['issued_to'] ?? '') !== ''
            || $this->text($row['received_by'] ?? '') !== ''
            || $this->text($row['assigned_to'] ?? '') !== '';
        if ($hasAssignment) {
            $source['assignment_requested'] = true;
        }
        if (in_array($module, ['devices', 'monitors'], true)) {
            $availability = $hasAssignment ? 'Assigned' : (
                ! $this->stockReference($account, $source['status'])
                || $this->noteHold($source)
                || in_array($status, ['Defective', 'Out of Service', 'For Repair', 'Assigned', 'Deployed'], true)
                || $this->historicalAvailabilityHold($source['availability'])
                    ? 'Unavailable' : 'Available'
            );
            if ($brand === '') {
                $brand = 'Unknown';
                $statusWarnings[] = 'Missing brand; will register as Unknown.';
            }
        }
        $rawPurchaseDate = $this->text($row['purchase_date'] ?? $row['date_purchased'] ?? null);
        if (strtolower($rawPurchaseDate) === 'undetermined') {
            $rawPurchaseDate = '';
        }
        $purchaseDate = $this->date($rawPurchaseDate);

        $errors = [];
        if (! is_scalar($rawAccount)) {
            $errors[] = 'Account must be a name.';
        }
        array_push($errors, ...$statusErrors);
        if (isset($row['condition']) && $this->text($row['condition']) !== '' && $condition === null) {
            $errors[] = "Condition '{$this->text($row['condition'])}' is not valid.";
        }
        if (isset($row['nature']) && $this->text($row['nature']) !== '' && $nature === null) {
            $errors[] = "Nature '{$this->text($row['nature'])}' is not valid.";
        }
        if ($rawPurchaseDate !== '' && $purchaseDate === null) {
            $errors[] = "Purchase date '{$rawPurchaseDate}' is not valid.";
        }

        $base = [
            'import_source' => $source,
            'asset_tag' => $assetTag,
            'serial_number' => $serial,
            'status' => $status,
            'condition' => $condition,
            'price' => null,
            'purchase_date' => $purchaseDate,
            'account' => $account,
            'location' => null,
            'site' => null,
            'notes' => null,
        ];

        switch ($module) {
            case 'system_units':
                $name = $this->text($brand);

                return [[
                    'import_source' => $source,
                    'asset_tag' => $assetTag,
                    'serial_number' => $serial,
                    'name' => $name !== '' ? $name : 'PC',
                    'system_type' => 'Desktop',
                    'status' => $status,
                    'condition' => $condition,
                    'nature' => $nature,
                    'purchase_date' => $purchaseDate,
                    'account' => $account,
                ], $errors, $statusWarnings];

            case 'devices':
                return [[
                    'import_source' => $source,
                    'asset_tag' => $assetTag,
                    'serial_number' => $serial,
                    'device_type' => match ($this->unit($row)) {
                        'mobile' => 'Mobile', 'tablet' => 'Tablet', 'mac' => 'MAC', 'laptop' => 'Laptop',
                        default => 'Desktop',
                    },
                    'brand' => $brand,
                    'model' => $model,
                    'status' => $status,
                    'availability' => $availability,
                    'condition' => $condition,
                    'nature' => $nature,
                    'price' => null,
                    'purchase_date' => $purchaseDate,
                    'account' => $account,
                    'issued_to' => null,
                    'received_by' => null,
                    'location' => null,
                    'site' => null,
                    'notes' => null,
                ], $errors, $statusWarnings];

            case 'monitors':
                return [array_merge($base, [
                    'brand' => $brand,
                    'model' => $model,
                    'screen_size' => null,
                    'resolution' => null,
                    'monitor_type' => null,
                    'availability' => $availability,
                    'nature' => $nature,
                    'issued_to' => null,
                    'received_by' => null,
                ]), $errors, $statusWarnings];

            case 'parts':
                $unit = $this->unit($row);
                $partType = $unit === 'laptop' ? 'Laptop' : 'Cellphone';
                return [array_merge($base, [
                    'name' => $brand !== '' ? $brand : $partType,
                    'brand' => $brand !== '' ? $brand : null,
                    'part_type' => $partType,
                    'quantity' => 1,
                    'low_stock_threshold' => 0,
                    'nature' => $nature,
                ]), $errors, $statusWarnings];

            case 'other_assets':
                return [array_merge($base, [
                    'name' => $brand !== '' ? $brand . ' UPS' : 'UPS',
                    'category' => 'Appliance',
                    'details' => 'UPS (Uninterruptible Power Supply)',
                    'nature' => $nature,
                    'assigned_to' => null,
                ]), $errors, $statusWarnings];

            case 'peripherals':
                $unit = $this->unit($row);
                $type = match ($unit) {
                    'webcam', 'web cam' => 'Web Cam',
                    'yjack', 'y jack' => 'YJack',
                    default => ucfirst($unit),
                };
                return [array_merge($base, [
                    'peripheral_type' => $type,
                    'brand' => $brand !== '' ? $brand : null,
                    'model' => $model,
                    'description' => null,
                    'quantity' => 1,
                    'low_stock_threshold' => 0,
                ]), $errors, $statusWarnings];

            default:
                return [[], ['Unknown module'], []];
        }
    }
}
