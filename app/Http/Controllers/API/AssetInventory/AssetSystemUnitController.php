<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\StoreAssetSystemUnitRequest;
use App\Http\Resources\AssetInventory\AssetSystemUnitResource;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Services\AssetInventorySearch;
use App\Services\AssetSiteService;
use App\Services\AssetUsageGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AssetSystemUnitController extends Controller
{
    public function get_all(Request $request, AssetInventorySearch $inventorySearch, AssetUsageGuard $guard)
    {
        Gate::authorize('viewAny', AssetSystemUnit::class);
        $filters = $request->validate([
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'search' => ['nullable', 'string', 'max:150'],
            'type' => ['nullable', Rule::in(AssetSystemUnit::TYPES)],
            'status' => ['nullable', Rule::in(AssetSystemUnit::STATUSES)],
            'location' => ['nullable', 'string', 'max:150'],
        ]);

        $query = AssetSystemUnit::query()->latest()->latest('id');
        if (($term = trim($filters['search'] ?? '')) !== '') {
            $query->where(function ($search) use ($term) {
                foreach (['name', 'asset_tag', 'serial_number', 'cpu', 'os', 'station', 'account'] as $column) {
                    $search->orWhereLike($column, "%{$term}%");
                }
            });
        }
        foreach (['type' => 'system_type', 'status' => 'status', 'location' => 'location'] as $filter => $column) {
            if (isset($filters[$filter])) {
                $query->where($column, $filters[$filter]);
            }
        }

        // The stats cards describe the whole inventory, not the filtered page.
        $stats = [
            'total' => AssetSystemUnit::count(),
            'available' => AssetUsageGuard::applyIssuanceFilter(AssetSystemUnit::where('status', 'Available'), 'system_units')->count(),
            'assigned' => AssetSystemUnit::where('status', 'Assigned')->count(),
            'custom' => AssetSystemUnit::whereRaw('LOWER(name) LIKE ?', ['%custom%'])->count(),
        ];

        $units = $query->paginate((int) ($filters['per_page'] ?? 10))->appends($filters);
        $guard->attachProtection($units->getCollection());
        $inventorySearch->attachCurrentRecipients($units->getCollection(), 'system_units');

        return AssetSystemUnitResource::collection($units)->additional(['stats' => $stats]);
    }

    public function create_device(StoreAssetSystemUnitRequest $request, AssetSiteService $sites)
    {
        $attributes = $sites->attributes($this->attributes($request->validated()));
        $unit = AssetSystemUnit::create($attributes);

        return (new AssetSystemUnitResource($unit))->response()->setStatusCode(201);
    }

    public function get_device(AssetSystemUnit $assetSystemUnit)
    {
        Gate::authorize('view', $assetSystemUnit);

        return new AssetSystemUnitResource($assetSystemUnit);
    }

    public function update_device(StoreAssetSystemUnitRequest $request, AssetSystemUnit $assetSystemUnit, AssetUsageGuard $guard, AssetSiteService $sites)
    {
        $values = $this->attributes($request->validated());
        return DB::transaction(function () use ($assetSystemUnit, $guard, $sites, $values) {
            $unit = AssetSystemUnit::query()->lockForUpdate()->findOrFail($assetSystemUnit->getKey());
            $guard->ensureEditable($unit, $values);
            $unit->update($sites->attributes($values, $unit));

            return new AssetSystemUnitResource($unit->fresh());
        }, 3);
    }

    public function delete_device(AssetSystemUnit $assetSystemUnit, AssetUsageGuard $guard)
    {
        Gate::authorize('delete', $assetSystemUnit);
        DB::transaction(function () use ($assetSystemUnit, $guard) {
            $unit = AssetSystemUnit::query()->lockForUpdate()->findOrFail($assetSystemUnit->getKey());
            $guard->ensureDeletable($unit);
            $unit->delete();
        }, 3);

        return response()->json(null, 204);
    }

    private function attributes(array $values): array
    {
        $columns = ['type' => 'system_type'];
        $attributes = [];
        foreach (['asset_tag', 'serial_number', 'name', 'type', 'cpu', 'ram', 'storage', 'os', 'status', 'condition', 'nature', 'price', 'purchase_date', 'account', 'location', 'station', 'siteId'] as $key) {
            // Only what was sent is written, so a partial update cannot blank the other columns.
            if (array_key_exists($key, $values)) {
                $attributes[$columns[$key] ?? $key] = $values[$key];
            }
        }

        return $attributes;
    }
}
