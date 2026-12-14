<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\InspectAssetReturnRequest;
use App\Http\Requests\AssetInventory\StoreAssetReturnRequest;
use App\Http\Resources\AssetInventory\AssetReturnIssuedResource;
use App\Http\Resources\AssetInventory\AssetReturnResource;
use App\Models\AssetInventory\AssetReturn;
use App\Services\AssetInventorySearch;
use App\Services\AssetReturnService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class AssetReturnController extends Controller
{
    public function __construct(private AssetReturnService $service) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', AssetReturn::class);
        $filters = $request->validate([
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'search' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', Rule::in(AssetReturn::STATUSES)],
            'reason' => ['nullable', Rule::in(AssetReturn::REASONS)],
            'condition' => ['nullable', Rule::in(AssetReturn::CONDITIONS)],
        ]);

        return AssetReturnResource::collection($this->service->paginateReturns($filters))
            ->response()->header('Cache-Control', 'private, no-store');
    }

    public function issued(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', AssetReturn::class);
        $filters = $request->validate([
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'search' => ['nullable', 'string', 'max:150'],
            'category' => ['nullable', Rule::in(array_column(AssetInventorySearch::SOURCES, 0))],
        ]);

        return AssetReturnIssuedResource::collection($this->service->held($filters))
            ->response()->header('Cache-Control', 'private, no-store');
    }

    public function store(StoreAssetReturnRequest $request): JsonResponse
    {
        $assetReturn = $this->service->record($request->user(), $request->validated());

        return (new AssetReturnResource($assetReturn))
            ->response()->setStatusCode(201)->header('Cache-Control', 'private, no-store');
    }

    public function inspect(InspectAssetReturnRequest $request, AssetReturn $assetReturn): JsonResponse
    {
        $result = $this->service->inspect(
            $assetReturn,
            $request->user(),
            $request->validated('disposition'),
            $request->validated('inspectionNotes'),
        );

        return (new AssetReturnResource($result))
            ->response()->header('Cache-Control', 'private, no-store');
    }
}
