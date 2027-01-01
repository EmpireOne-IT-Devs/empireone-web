<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\User;

class AssetSystemUnitPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function view(User $user, AssetSystemUnit $assetSystemUnit): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function create(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function update(User $user, AssetSystemUnit $assetSystemUnit): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function delete(User $user, AssetSystemUnit $assetSystemUnit): bool
    {
        return $user->hasAssetInventoryAccess();
    }
}
