<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAssetInventoryAccess
{
    public function handle(Request $request, Closure $next, ?string $ability = null): Response
    {
        $user = $request->user();
        abort_unless($user && match ($ability) {
            'liability' => $user->canManageLiabilityForms(),
            'requests' => $user->canUseAssetRequests(),
            default => $user->hasAssetInventoryAccess(),
        }, 403);

        return $next($request);
    }
}
