<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetPurchaseRequest;
use App\Models\AssetInventory\AssetPurchaseRequestStep;
use App\Models\User;

class AssetPurchaseRequestPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canUseAssetRequests();
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function reviewAny(User $user): bool
    {
        if ($user->role !== User::ROLE_ADMIN) {
            return false;
        }

        if (AssetPurchaseRequestStep::query()->where('assigned_user_id', $user->getKey())
            ->where('status', 'pending')->exists()) {
            return true;
        }
        foreach (array_keys(config('purchase_request.steps')) as $step) {
            if ($this->decide($user, $step)) {
                return true;
            }
        }

        return false;
    }

    public function view(User $user, AssetPurchaseRequest $request): bool
    {
        return (string) $request->requester_id === (string) $user->getKey()
            || ($user->role === User::ROLE_ADMIN
                && ($request->steps()->where('assigned_user_id', $user->getKey())->exists()
                || collect(array_keys(config('purchase_request.steps')))
                    ->contains(fn (string $step) => $this->decide($user, $step, $request))));
    }

    public function decide(User $user, string $step, ?AssetPurchaseRequest $request = null): bool
    {
        $assigned = $request?->steps()->where('key', $step)->value('assigned_user_id');
        if ($assigned === null) {
            $routeRequest = request()->route('purchaseRequest');
            if ($routeRequest instanceof AssetPurchaseRequest) {
                $assigned = $routeRequest->steps()->where('key', $step)->value('assigned_user_id');
            }
        }
        // Approvers are assigned by user or email and may sit outside the granted departments.
        if ($assigned !== null) {
            return $user->role === User::ROLE_ADMIN && (string) $assigned === (string) $user->getKey();
        }
        $email = config('purchase_request.steps.'.$step.'.email');

        return $user->role === User::ROLE_ADMIN && $user->hasVerifiedEmail()
            && is_string($email) && trim($email) !== ''
            && strcasecmp(trim($email), (string) $user->email) === 0;
    }

}
