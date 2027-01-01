<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetDevice;
use App\Models\User;

class AssetDevicePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function view(User $user, AssetDevice $assetDevice): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function create(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function update(User $user, AssetDevice $assetDevice): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function delete(User $user, AssetDevice $assetDevice): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function import(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }
}
