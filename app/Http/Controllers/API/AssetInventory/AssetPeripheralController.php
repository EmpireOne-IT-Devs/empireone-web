<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\StoreAssetPeripheralRequest;
use App\Http\Resources\AssetInventory\AssetPeripheralResource;
use App\Models\AssetInventory\AssetPeripheral;
use App\Services\AssetInventorySearch;
use App\Services\AssetSiteService;
use App\Services\AssetUsageGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;

class AssetPeripheralController extends Controller
{
    public function get_all(Request $request, AssetInventorySearch $inventorySearch, AssetUsageGuard $guard)
    {
        Gate::authorize('viewAny', AssetPeripheral::class);

        $query = AssetPeripheral::query()->latest();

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

        $statsQuery = clone $query;
        $stats = [
            'total' => (clone $statsQuery)->count(),
            'in_stock' => (clone $statsQuery)
                ->where('quantity', '>', 0)
                ->whereRaw('quantity >= COALESCE(low_stock_threshold, 0)')
                ->count(),
            'low' => (clone $statsQuery)
                ->where('quantity', '>', 0)
                ->whereRaw('quantity < COALESCE(low_stock_threshold, 0)')
                ->count(),
            'out' => (clone $statsQuery)->where('quantity', 0)->count(),
        ];

        $perPage = min((int) $request->query('per_page', 10), 100);
        $peripherals = $query->paginate($perPage)->appends($request->query());
        $guard->attachProtection($peripherals->getCollection());
        $inventorySearch->attachCurrentRecipients($peripherals->getCollection(), 'peripherals');

        return AssetPeripheralResource::collection($peripherals)
            ->additional(['stats' => $stats]);
    }

    public function create_device(StoreAssetPeripheralRequest $request, AssetSiteService $sites)
    {
        Gate::authorize('create', AssetPeripheral::class);
        $model = AssetPeripheral::create($sites->attributes($request->validated()));
        return (new AssetPeripheralResource($model))->response()->setStatusCode(201);
    }

    public function get_device(AssetPeripheral $assetPeripheral)
    {
        Gate::authorize('view', $assetPeripheral);
        return new AssetPeripheralResource($assetPeripheral);
    }

    public function update_device(StoreAssetPeripheralRequest $request, AssetPeripheral $assetPeripheral, AssetUsageGuard $guard, AssetSiteService $sites)
    {
        Gate::authorize('update', $assetPeripheral);
        $values = $request->validated();
        return DB::transaction(function () use ($assetPeripheral, $guard, $sites, $values) {
            $asset = AssetPeripheral::query()->lockForUpdate()->findOrFail($assetPeripheral->getKey());
            $guard->ensureEditable($asset, $values);
            $asset->update($sites->attributes($values, $asset));
            return new AssetPeripheralResource($asset->fresh());
        }, 3);
    }

    public function delete_device(AssetPeripheral $assetPeripheral, AssetUsageGuard $guard)
    {
        Gate::authorize('delete', $assetPeripheral);
        DB::transaction(function () use ($assetPeripheral, $guard) {
            $asset = AssetPeripheral::query()->lockForUpdate()->findOrFail($assetPeripheral->getKey());
            $guard->ensureDeletable($asset);
            $asset->delete();
        }, 3);
        return response()->json(null, 204);
    }
}