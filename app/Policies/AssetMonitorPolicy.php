<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetMonitor;
use App\Models\User;

class AssetMonitorPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function view(User $user, AssetMonitor $assetMonitor): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function create(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function update(User $user, AssetMonitor $assetMonitor): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function delete(User $user, AssetMonitor $assetMonitor): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function import(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }
}