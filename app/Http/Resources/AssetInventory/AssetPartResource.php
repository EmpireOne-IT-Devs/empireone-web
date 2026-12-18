<?php

namespace App\Http\Resources\AssetInventory;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use App\Services\AssetUsageGuard;

class AssetPartResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'assetTag' => $this->asset_tag,
            'serialNumber' => $this->serial_number,
            'name' => $this->name,
            'brand' => $this->brand,
            'partType' => $this->part_type,
            'quantity' => (int) $this->quantity,
            'lowStockThreshold' => (int) $this->low_stock_threshold,
            'status' => $this->status,
            'condition' => $this->condition,
            'nature' => $this->nature,
            'price' => $this->price !== null ? (float) $this->price : null,
            'purchaseDate' => $this->purchase_date?->toDateString(),
            'account' => $this->account,
            'location' => $this->location,
            'siteId' => $this->site_id,
            'siteName' => $this->assetSite?->name,
            'locationId' => $this->location_id,
            'locationName' => $this->assetLocation?->name,
            'site' => $this->site,
            'issuedTo' => $this->issued_to,
            'notes' => $this->notes,
            'lifecycleLock' => $this->lifecycle_lock ?? app(AssetUsageGuard::class)->protectionState($this->resource),
            'createdAt' => $this->created_at?->toDateTimeString(),
        ];
    }
}
