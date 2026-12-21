<?php

namespace App\Services;

use App\Models\AssetInventory\AssetDevice;

class AssetDeviceImportService
{
    public function __construct(private AssetImportService $imports) {}

    /**
     * Import valid device rows while reporting invalid, review and duplicate rows.
     *
     * @param  array<int, mixed>  $rows  Submitted rows; invalid row shapes are reported individually.
     * @return array{imported: int, skipped: array, rows: array}
     */
    public function import(array $rows, ?int $siteId = null): array
    {
        $rows = array_map(
            static fn (mixed $row): array => is_array($row) ? $row : [],
            array_values($rows),
        );

        return $this->imports->import(AssetDevice::class, $rows, $siteId);
    }
}
