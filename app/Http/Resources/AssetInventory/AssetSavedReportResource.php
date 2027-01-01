<?php

namespace App\Http\Resources\AssetInventory;

use App\Services\AssetReportService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssetSavedReportResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'name' => $this->name,
            'type' => $this->report_type,
            'typeLabel' => AssetReportService::TYPES[$this->report_type]['label'] ?? $this->report_type,
            'filters' => (object) ($this->filters ?? []),
            'locationName' => $this->location_name,
            'format' => $this->format,
            'createdBy' => $this->user?->name,
            'createdAt' => $this->created_at?->toISOString(),
            'lastGeneratedAt' => $this->last_generated_at?->toISOString(),
        ];
    }
}
