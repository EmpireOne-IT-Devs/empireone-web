<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetReturn;
use App\Models\User;

class AssetReturnPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->role === User::ROLE_ADMIN;
    }

    public function view(User $user, AssetReturn $assetReturn): bool
    {
        return $this->viewAny($user);
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function inspect(User $user, AssetReturn $assetReturn): bool
    {
        return $this->viewAny($user);
    }
}
