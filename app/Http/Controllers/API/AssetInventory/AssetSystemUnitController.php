<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\StoreAssetSystemUnitRequest;
use App\Http\Resources\AssetInventory\AssetSystemUnitResource;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Services\AssetSiteService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class AssetSystemUnitController extends Controller
{
    public function get_all(Request $request)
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
            'available' => AssetSystemUnit::where('status', 'Available')->count(),
            'assigned' => AssetSystemUnit::where('status', 'Assigned')->count(),
            'custom' => AssetSystemUnit::whereRaw('LOWER(name) LIKE ?', ['%custom%'])->count(),
        ];

        return AssetSystemUnitResource::collection(
            $query->paginate((int) ($filters['per_page'] ?? 10))->appends($filters),
        )->additional(['stats' => $stats]);
    }

    public function create_device(StoreAssetSystemUnitRequest $request, AssetSiteService $sites)
    {
        $attributes = $sites->attributes($this->attributes($request->validated()));

        // Two saves can pick the same asset tag; the unique index rejects one and it retries with the next tag.
        $unit = retry(
            3,
            fn () => AssetSystemUnit::create($attributes),
            0,
            fn ($error) => $error instanceof UniqueConstraintViolationException,
        );

        return (new AssetSystemUnitResource($unit))->response()->setStatusCode(201);
    }

    public function get_device(AssetSystemUnit $assetSystemUnit)
    {
        Gate::authorize('view', $assetSystemUnit);

        return new AssetSystemUnitResource($assetSystemUnit);
    }

    public function update_device(StoreAssetSystemUnitRequest $request, AssetSystemUnit $assetSystemUnit, AssetSiteService $sites)
    {
        $assetSystemUnit->update($sites->attributes($this->attributes($request->validated()), $assetSystemUnit));

        return new AssetSystemUnitResource($assetSystemUnit->fresh());
    }

    public function delete_device(AssetSystemUnit $assetSystemUnit)
    {
        Gate::authorize('delete', $assetSystemUnit);
        $assetSystemUnit->delete();

        return response()->json(null, 204);
    }

    private function attributes(array $values): array
    {
        $columns = ['type' => 'system_type'];
        $attributes = [];
        foreach (['name', 'type', 'cpu', 'ram', 'storage', 'os', 'status', 'location', 'station', 'siteId'] as $key) {
            // Only what was sent is written, so a partial update cannot blank the other columns.
            if (array_key_exists($key, $values)) {
                $attributes[$columns[$key] ?? $key] = $values[$key];
            }
        }

        return $attributes;
    }
}
