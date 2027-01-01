<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\FilterAssetDashboardRequest;
use App\Http\Resources\AssetInventory\AssetDashboardResource;
use App\Models\AssetInventory\AssetDevice;
use App\Services\AssetDashboardService;
use Illuminate\Support\Facades\Gate;

class AssetDashboardController extends Controller
{
    public function __invoke(FilterAssetDashboardRequest $request, AssetDashboardService $service): AssetDashboardResource
    {
        Gate::authorize('viewAny', AssetDevice::class);

        return new AssetDashboardResource($service->summary(
            $request->validated('location'), $request->user()->canManageLiabilityForms(),
            $request->user()->assetArea(),
        ));
    }
}
