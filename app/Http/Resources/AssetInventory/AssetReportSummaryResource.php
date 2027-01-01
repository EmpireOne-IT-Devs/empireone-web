<?php

namespace App\Http\Resources\AssetInventory;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssetReportSummaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'key' => $this->resource['key'],
            'count' => $this->resource['count'],
            'lastGeneratedAt' => $this->resource['lastGeneratedAt'],
            'statuses' => $this->resource['statuses'],
            'supportsLocation' => $this->resource['supportsLocation'],
        ];
    }
}
