<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\User;

class AssetOtherAssetPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function view(User $user, AssetOtherAsset $assetOtherAsset): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function create(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function update(User $user, AssetOtherAsset $assetOtherAsset): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function delete(User $user, AssetOtherAsset $assetOtherAsset): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function import(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }
}