<?php

namespace App\Http\Resources\AssetInventory;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** One preview row: cell values in the same order as the report's column headings. */
class AssetReportRowResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return ['cells' => array_values($this->resource)];
    }
}
