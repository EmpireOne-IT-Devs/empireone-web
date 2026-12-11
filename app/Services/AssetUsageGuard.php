<?php

namespace App\Services;

use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetReturn;
use Illuminate\Database\Eloquent\Model;

class AssetUsageGuard
{
    /**
     * A liability form stores a copy of the asset. Acknowledgment fails if the asset no longer matches it.
     */
    public function ensureEditable(Model $asset): void
    {
        $this->ensureNoPendingReturn($asset);
        $request = $this->reservation($asset);
        $awaiting = $request && $request->status === AssetItemRequest::APPROVED
            && $request->liabilityForm()->where('status', AssetLiabilityForm::PENDING)->exists();

        abort_if($awaiting, 409, "This asset is waiting for acknowledgment on item request {$request?->item_request_id}. "
            .'It can be edited after the liability form is acknowledged or voided.');
    }

    public function ensureDeletable(Model $asset): void
    {
        $this->ensureNoPendingReturn($asset);
        $this->ensureNotHeld($asset);
        $request = $this->reservation($asset);

        abort_if($request !== null, 409, "This asset is reserved by item request {$request?->item_request_id}. "
            .'It can be deleted after that request is rejected, voided or issued.');
    }

    private function reservation(Model $asset): ?AssetItemRequest
    {
        $type = array_search($asset::class, AssetItemRequest::ASSETS, true);
        if ($type === false) {
            return null;
        }

        return AssetItemRequest::where('asset_type', $type)->where('asset_id', $asset->getKey())
            ->where('reservation_active', true)->first();
    }

    private function ensureNoPendingReturn(Model $asset): void
    {
        if (! AssetReturn::query()->getConnection()->getSchemaBuilder()->hasTable('asset_returns')) {
            return;
        }
        $category = AssetInventorySearch::categoryForModel($asset::class);
        if ($category === null) {
            return;
        }

        $pending = AssetReturn::query()->where('status', AssetReturn::PENDING_INSPECTION)
            ->whereHas('issuance', fn ($issuance) => $issuance
                ->where('asset_category', $category)->where('asset_id', $asset->getKey()))
            ->exists();
        abort_if($pending, 409, 'This asset cannot be edited or deleted until its return inspection is complete.');
    }

    private function ensureNotHeld(Model $asset): void
    {
        $category = AssetInventorySearch::categoryForModel($asset::class);
        if ($category === null || ! AssetLiabilityFormAsset::tableExists()) {
            return;
        }

        $held = AssetLiabilityFormAsset::held()
            ->where('asset_category', $category)->where('asset_id', $asset->getKey())->exists();
        abort_if($held, 409, 'This asset is currently issued and cannot be deleted until its return is completed.');
    }
}
