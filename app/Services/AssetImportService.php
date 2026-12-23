<?php

namespace App\Services;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AssetImportService
{
    public function __construct(
        private AssetSiteService $sites,
        private AssetImportRowValidator $validator,
    ) {}

    /**
     * @param  class-string  $modelClass  An approved asset model.
     * @param  array<int, array<string, mixed>>  $rows  Normalized import rows.
     * @return array{imported: int, skipped: array, rows: array}
     */
    public function import(string $modelClass, array $rows, ?int $siteId = null): array
    {
        $siteAttributes = $siteId === null ? [] : $this->sites->attributes(['siteId' => $siteId]);
        $category = AssetInventorySearch::categoryForModel($modelClass) ?? 'unknown';
        $imported = 0;
        $report = [];
        $skipped = [];
        $supportsTransactions = $this->supportsTransactions($modelClass);

        foreach (array_values($rows) as $index => $row) {
            $checked = $this->validator->inspect($modelClass, $row, $index + 2);
            $attributes = $checked['attributes'];
            $sourceRow = $checked['sourceRow'];
            $assetTag = $attributes['asset_tag'] ?? null;

            if ($checked['errors'] !== []) {
                $rowResult = $this->rowResult(
                    $sourceRow,
                    $checked['category'],
                    'invalid',
                    implode(' ', $checked['errors']),
                    $assetTag,
                );
                $report[] = $rowResult;
                $skipped[] = $rowResult;
                continue;
            }

            if ($checked['review'] !== null) {
                $rowResult = $this->rowResult(
                    $sourceRow,
                    $checked['category'],
                    'review',
                    $checked['review'],
                    $assetTag,
                );
                $report[] = $rowResult;
                $skipped[] = $rowResult;
                continue;
            }

            $serial = $attributes['serial_number'] ?? null;
            $values = [
                ...$attributes,
                ...$siteAttributes,
                'imported_at' => now(),
            ];

            try {
                $create = function () use ($modelClass, $assetTag, $serial, $values, $checked): ?string {
                    $duplicate = $this->duplicateReason($modelClass, $assetTag, $serial);
                    if ($duplicate !== null) {
                        return $duplicate;
                    }

                    $asset = new $modelClass($values);
                    $asset->import_hold = $checked['hold'];
                    $asset->import_source = $checked['source'] === null
                        ? null : json_encode($checked['source'], JSON_THROW_ON_ERROR);
                    $asset->save();

                    return null;
                };
                if ($supportsTransactions) {
                    $duplicate = $modelClass::query()->getConnection()->transaction($create);
                } else {
                    $duplicate = $create();
                }

                if ($duplicate !== null) {
                    $rowResult = $this->rowResult($sourceRow, $category, 'skipped', $duplicate, $assetTag);
                    $report[] = $rowResult;
                    $skipped[] = $rowResult;
                    continue;
                }

                $imported++;
                $report[] = $this->rowResult($sourceRow, $category, 'imported', null, $assetTag);
            } catch (QueryException $exception) {
                $duplicate = $this->duplicateReason($modelClass, $assetTag, $serial);
                if ($duplicate !== null) {
                    $rowResult = $this->rowResult($sourceRow, $category, 'skipped', $duplicate, $assetTag);
                    $report[] = $rowResult;
                    $skipped[] = $rowResult;
                    continue;
                }

                Log::error('Asset import row failed to save.', [
                    'category' => $category,
                    'source_row' => $sourceRow,
                    'exception' => $exception->getMessage(),
                ]);
                $rowResult = $this->rowResult(
                    $sourceRow,
                    $category,
                    'failed',
                    'The database rejected this row.',
                    $assetTag,
                );
                $report[] = $rowResult;
                $skipped[] = $rowResult;
            }
        }

        return [
            'imported' => $imported,
            'skipped' => $skipped,
            'rows' => $report,
        ];
    }

    /** Batch preview lookups; commit checks again inside the transaction. */
    public function existingDuplicates(string $modelClass, array $rows): array
    {
        $duplicates = [];
        $insensitive = (new $modelClass)->getConnection()->getDriverName() === 'mysql';
        $key = static fn ($value) => $insensitive ? mb_strtolower($value) : $value;
        foreach (['asset_tag' => 'Duplicate asset tag', 'serial_number' => 'Duplicate serial number'] as $field => $reason) {
            $values = array_filter(array_column($rows, $field), fn ($value) => filled($value));
            if ($values === []) {
                continue;
            }
            $existing = $modelClass::withTrashed()->whereIn($field, $values)
                ->get([$field, 'deleted_at'])->keyBy(fn ($asset) => $key($asset->$field));
            foreach ($rows as $index => $row) {
                if (filled($row[$field] ?? null) && $existing->has($key($row[$field]))) {
                    $match = $existing->get($key($row[$field]));
                    $duplicates[$index] ??= $reason.($match->trashed() ? ' in archived inventory.' : ' in registered inventory.');
                }
            }
        }

        return $duplicates;
    }

    private function duplicateReason(string $modelClass, ?string $assetTag, ?string $serial): ?string
    {
        if ($assetTag !== null && $modelClass::withTrashed()->where('asset_tag', $assetTag)->exists()) {
            return 'Duplicate asset tag';
        }

        if ($serial !== null && $modelClass::withTrashed()->where('serial_number', $serial)->exists()) {
            return 'Duplicate serial number';
        }

        return null;
    }

    private function supportsTransactions(string $modelClass): bool
    {
        $model = new $modelClass;
        $connection = $model->getConnection();

        if ($connection->getDriverName() !== 'mysql') {
            return in_array($connection->getDriverName(), ['sqlite', 'pgsql', 'sqlsrv'], true);
        }

        $table = $model->getTable();
        $engine = $connection->selectOne(
            'SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
            [$table],
        );

        return $engine !== null && in_array(strtolower((string) $engine->ENGINE), ['innodb', 'ndbcluster'], true);
    }

    private function rowResult(
        int $sourceRow,
        string $category,
        string $result,
        ?string $reason,
        ?string $assetTag,
    ): array {
        return [
            'sourceRow' => $sourceRow,
            'category' => $category,
            'result' => $result,
            'reason' => $reason,
            'asset_tag' => $assetTag,
            'row' => $sourceRow,
        ];
    }
}
