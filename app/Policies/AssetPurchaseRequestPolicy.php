<?php

namespace App\Policies;

use App\Models\AssetInventory\AssetPurchaseRequest;
use App\Models\AssetInventory\AssetPurchaseRequestStep;
use App\Models\User;

class AssetPurchaseRequestPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->role === User::ROLE_ADMIN;
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function reviewAny(User $user): bool
    {
        if (! $this->viewAny($user)) {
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
        return $this->viewAny($user)
            && ((string) $request->requester_id === (string) $user->getKey()
                || $request->steps()->where('assigned_user_id', $user->getKey())->exists()
                || collect(array_keys(config('purchase_request.steps')))
                    ->contains(fn (string $step) => $this->decide($user, $step, $request)));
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
        if ($assigned !== null) {
            return $this->viewAny($user) && (string) $assigned === (string) $user->getKey();
        }
        $email = config('purchase_request.steps.'.$step.'.email');

        return $this->viewAny($user) && $user->hasVerifiedEmail()
            && is_string($email) && trim($email) !== ''
            && strcasecmp(trim($email), (string) $user->email) === 0;
    }

}
