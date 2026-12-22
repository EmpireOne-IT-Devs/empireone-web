<?php

namespace App\Http\Resources\AssetInventory;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use App\Services\AssetUsageGuard;

class AssetSystemUnitResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->asset_tag,
            'uuid' => $this->uuid,
            'serialNumber' => $this->serial_number,
            'name' => $this->name,
            'type' => $this->system_type,
            'cpu' => $this->cpu,
            'ram' => $this->ram,
            'storage' => $this->storage,
            'os' => $this->os,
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
            'station' => $this->station,
            'issuedTo' => $this->issued_to,
            'customBuilt' => str_contains(mb_strtolower($this->name), 'custom'),
            'lifecycleLock' => $this->lifecycle_lock ?? app(AssetUsageGuard::class)->protectionState($this->resource),
            'createdAt' => $this->created_at?->toDateTimeString(),
        ];
    }
}
