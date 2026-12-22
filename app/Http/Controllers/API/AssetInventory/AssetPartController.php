<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\StoreAssetPartRequest;
use App\Http\Resources\AssetInventory\AssetPartResource;
use App\Models\AssetInventory\AssetPart;
use App\Services\AssetInventorySearch;
use App\Services\AssetInventoryStats;
use App\Services\AssetSiteService;
use App\Services\AssetUsageGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;

class AssetPartController extends Controller
{
    public function get_all(Request $request, AssetInventorySearch $inventorySearch, AssetUsageGuard $guard, AssetInventoryStats $stats)
    {
        Gate::authorize('viewAny', AssetPart::class);

        $query = AssetPart::query()->latest();

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('asset_tag', 'like', "%{$search}%")
                    ->orWhere('serial_number', 'like', "%{$search}%");
            });
        }

        foreach (['status', 'condition'] as $filter) {
            if ($value = $request->query($filter)) {
                $query->where($filter, $value);
            }
        }

        $counts = $stats->stock($query);
        $perPage = min((int) $request->query('per_page', 10), 100);
        $parts = $query->paginate($perPage)->appends($request->query());
        $guard->attachProtection($parts->getCollection());
        $inventorySearch->attachCurrentRecipients($parts->getCollection(), 'parts');

        return AssetPartResource::collection($parts)->additional(['stats' => $counts]);
    }

    public function create_device(StoreAssetPartRequest $request, AssetSiteService $sites)
    {
        Gate::authorize('create', AssetPart::class);
        $model = AssetPart::create($sites->attributes($request->validated()));
        return (new AssetPartResource($model))->response()->setStatusCode(201);
    }

    public function get_device(AssetPart $assetPart)
    {
        Gate::authorize('view', $assetPart);
        return new AssetPartResource($assetPart);
    }

    public function update_device(StoreAssetPartRequest $request, AssetPart $assetPart, AssetUsageGuard $guard, AssetSiteService $sites)
    {
        Gate::authorize('update', $assetPart);
        $values = $request->validated();
        return DB::transaction(function () use ($assetPart, $guard, $sites, $values) {
            $asset = AssetPart::query()->lockForUpdate()->findOrFail($assetPart->getKey());
            $guard->ensureEditable($asset, $values);
            $asset->update($sites->attributes($values, $asset));
            return new AssetPartResource($asset->fresh());
        }, 3);
    }

    public function delete_device(AssetPart $assetPart, AssetUsageGuard $guard)
    {
        Gate::authorize('delete', $assetPart);
        DB::transaction(function () use ($assetPart, $guard) {
            $asset = AssetPart::query()->lockForUpdate()->findOrFail($assetPart->getKey());
            $guard->ensureDeletable($asset);
            $asset->delete();
        }, 3);
        return response()->json(null, 204);
    }
}