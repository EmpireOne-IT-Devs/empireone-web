<?php

namespace App\Http\Resources\AssetInventory;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use App\Services\AssetUsageGuard;

class AssetMonitorResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'assetTag' => $this->asset_tag,
            'serialNumber' => $this->serial_number,
            'brand' => $this->brand,
            'model' => $this->model,
            'screenSize' => $this->screen_size,
            'resolution' => $this->resolution,
            'monitorType' => $this->monitor_type,
            'status' => $this->status,
            'availability' => $this->availability,
            'condition' => $this->condition,
            'nature' => $this->nature,
            'price' => $this->price !== null ? (float) $this->price : null,
            'purchaseDate' => $this->purchase_date?->toDateString(),
            'account' => $this->account,
            'issuedTo' => $this->issued_to,
            'receivedBy' => $this->received_by,
            'location' => $this->location,
            'siteId' => $this->site_id,
            'siteName' => $this->assetSite?->name,
            'locationId' => $this->location_id,
            'locationName' => $this->assetLocation?->name,
            'site' => $this->site,
            'notes' => $this->notes,
            'lifecycleLock' => $this->lifecycle_lock ?? app(AssetUsageGuard::class)->protectionState($this->resource),
            'createdAt' => $this->created_at?->toDateTimeString(),
        ];
    }
}
