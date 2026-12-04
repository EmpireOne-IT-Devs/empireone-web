<?php

namespace App\Models\AssetInventory\Concerns;

use App\Models\Location;
use App\Models\Site;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

trait HasAssetSite
{
    public function initializeHasAssetSite(): void
    {
        $this->with = array_unique([...$this->with, 'assetSite', 'assetLocation']);
    }

    // The existing "site" and "location" attributes contain legacy text.
    public function assetSite(): BelongsTo
    {
        return $this->belongsTo(Site::class, 'site_id');
    }

    public function assetLocation(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'location_id');
    }
}
