<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\StoreAssetMonitorRequest;
use App\Http\Resources\AssetInventory\AssetMonitorResource;
use App\Models\AssetInventory\AssetMonitor;
use App\Services\AssetInventoryStats;
use App\Services\AssetSiteService;
use App\Services\AssetUsageGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;

class AssetMonitorController extends Controller
{
    public function get_all(Request $request, AssetUsageGuard $guard, AssetInventoryStats $stats)
    {
        Gate::authorize('viewAny', AssetMonitor::class);

        $query = AssetMonitor::query()->latest();

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('asset_tag', 'like', "%{$search}%")
                    ->orWhere('serial_number', 'like', "%{$search}%");
            });
        }

        foreach (['status', 'condition', 'availability'] as $filter) {
            if ($value = $request->query($filter)) {
                $query->where($filter, $value);
            }
        }

        $counts = $stats->monitors($query);
        $perPage = min((int) $request->query('per_page', 10), 100);
        $monitors = $query->paginate($perPage)->appends($request->query());
        $guard->attachProtection($monitors->getCollection());

        return AssetMonitorResource::collection($monitors)->additional(['stats' => $counts]);
    }

    public function create_device(StoreAssetMonitorRequest $request, AssetSiteService $sites)
    {
        Gate::authorize('create', AssetMonitor::class);
        $model = AssetMonitor::create($sites->attributes($request->validated()));
        return (new AssetMonitorResource($model))->response()->setStatusCode(201);
    }

    public function get_device(AssetMonitor $assetMonitor)
    {
        Gate::authorize('view', $assetMonitor);
        return new AssetMonitorResource($assetMonitor);
    }

    public function update_device(StoreAssetMonitorRequest $request, AssetMonitor $assetMonitor, AssetUsageGuard $guard, AssetSiteService $sites)
    {
        Gate::authorize('update', $assetMonitor);
        $values = $request->validated();
        return DB::transaction(function () use ($assetMonitor, $guard, $sites, $values) {
            $asset = AssetMonitor::query()->lockForUpdate()->findOrFail($assetMonitor->getKey());
            $guard->ensureEditable($asset, $values);
            $asset->update($sites->attributes($values, $asset));
            return new AssetMonitorResource($asset->fresh());
        }, 3);
    }

    public function delete_device(AssetMonitor $assetMonitor, AssetUsageGuard $guard)
    {
        Gate::authorize('delete', $assetMonitor);
        DB::transaction(function () use ($assetMonitor, $guard) {
            $asset = AssetMonitor::query()->lockForUpdate()->findOrFail($assetMonitor->getKey());
            $guard->ensureDeletable($asset);
            $asset->delete();
        }, 3);
        return response()->json(null, 204);
    }
}