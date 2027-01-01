<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetSavedReport;
use App\Models\User;

class AssetSavedReportPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->role === User::ROLE_ADMIN;
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function view(User $user, AssetSavedReport $report): bool
    {
        return $this->viewAny($user);
    }

    public function update(User $user, AssetSavedReport $report): bool
    {
        return $this->viewAny($user);
    }

    public function delete(User $user, AssetSavedReport $report): bool
    {
        return $this->viewAny($user);
    }
}
