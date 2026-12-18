<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\StoreAssetOtherAssetRequest;
use App\Http\Resources\AssetInventory\AssetOtherAssetResource;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Services\AssetSiteService;
use App\Services\AssetUsageGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;

class AssetOtherAssetController extends Controller
{
    public function get_all(Request $request, AssetUsageGuard $guard)
    {
        Gate::authorize('viewAny', AssetOtherAsset::class);

        $query = AssetOtherAsset::query()->latest();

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

        $perPage = min((int) $request->query('per_page', 10), 100);
        $assets = $query->paginate($perPage)->appends($request->query());
        $guard->attachProtection($assets->getCollection());

        return AssetOtherAssetResource::collection($assets);
    }

    public function create_device(StoreAssetOtherAssetRequest $request, AssetSiteService $sites)
    {
        Gate::authorize('create', AssetOtherAsset::class);
        $model = AssetOtherAsset::create($sites->attributes($request->validated()));
        return (new AssetOtherAssetResource($model))->response()->setStatusCode(201);
    }

    public function get_device(AssetOtherAsset $assetOtherAsset)
    {
        Gate::authorize('view', $assetOtherAsset);
        return new AssetOtherAssetResource($assetOtherAsset);
    }

    public function update_device(StoreAssetOtherAssetRequest $request, AssetOtherAsset $assetOtherAsset, AssetUsageGuard $guard, AssetSiteService $sites)
    {
        Gate::authorize('update', $assetOtherAsset);
        $values = $request->validated();
        return DB::transaction(function () use ($assetOtherAsset, $guard, $sites, $values) {
            $asset = AssetOtherAsset::query()->lockForUpdate()->findOrFail($assetOtherAsset->getKey());
            $guard->ensureEditable($asset, $values);
            $asset->update($sites->attributes($values, $asset));
            return new AssetOtherAssetResource($asset->fresh());
        }, 3);
    }

    public function delete_device(AssetOtherAsset $assetOtherAsset, AssetUsageGuard $guard)
    {
        Gate::authorize('delete', $assetOtherAsset);
        DB::transaction(function () use ($assetOtherAsset, $guard) {
            $asset = AssetOtherAsset::query()->lockForUpdate()->findOrFail($assetOtherAsset->getKey());
            $guard->ensureDeletable($asset);
            $asset->delete();
        }, 3);
        return response()->json(null, 204);
    }
}