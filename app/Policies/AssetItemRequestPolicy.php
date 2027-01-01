<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetItemRequest;
use App\Models\User;

class AssetItemRequestPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canUseAssetRequests();
    }

    public function view(User $user, AssetItemRequest $request): bool
    {
        return $user->hasAssetInventoryAccess()
            || (string) $request->requester_id === (string) $user->getKey()
            || ($user->role === User::ROLE_ADMIN
                && ($request->steps()->where('assigned_user_id', $user->getKey())->exists()
                    || collect(array_keys(config('item_request.steps')))
                        ->contains(fn (string $step) => $this->decide($user, $step, $request))));
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function decide(User $user, string $step, ?AssetItemRequest $request = null): bool
    {
        $assigned = $request?->steps()->where('key', $step)->value('assigned_user_id');
        if ($assigned === null) {
            $routeRequest = request()->route('itemRequest');
            if ($routeRequest instanceof AssetItemRequest) {
                $assigned = $routeRequest->steps()->where('key', $step)->value('assigned_user_id');
            }
        }
        // Approvers are assigned by user or email and may sit outside the granted departments.
        if ($assigned !== null) {
            return $user->role === User::ROLE_ADMIN && (string) $assigned === (string) $user->getKey();
        }
        $email = trim((string) config('item_request.steps.'.$step.'.email'));

        return $user->role === User::ROLE_ADMIN && $user->hasVerifiedEmail()
            && $email !== '' && strcasecmp($email, (string) $user->email) === 0;
    }
}
