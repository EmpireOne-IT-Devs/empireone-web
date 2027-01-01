<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetPeripheral;
use App\Models\User;

class AssetPeripheralPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function view(User $user, AssetPeripheral $assetPeripheral): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function create(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function update(User $user, AssetPeripheral $assetPeripheral): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function delete(User $user, AssetPeripheral $assetPeripheral): bool
    {
        return $user->hasAssetInventoryAccess();
    }

    public function import(User $user): bool
    {
        return $user->hasAssetInventoryAccess();
    }
}