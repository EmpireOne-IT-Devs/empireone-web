<?php

namespace App\Services;

use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\AssetInventory\AssetReturn;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AssetReturnService
{
    public function held(array $filters): LengthAwarePaginator
    {
        $this->ensureReturnLedgerReady();
        $search = trim($filters['search'] ?? '');
        $pattern = '%'.strtr($search, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
        $query = AssetLiabilityFormAsset::held()
            ->with('form:id,uuid,employee_name,employee_number,issue_date,acknowledged_at,created_at')
            ->where(function (Builder $assets) use ($filters, $search, $pattern) {
                $this->addAssetCategoryBranches($assets, $filters, $pattern, $search !== '');

                if ($search !== '') {
                    $assets->orWhere(function (Builder $employeeMatches) use ($filters, $pattern) {
                        $employeeMatches->whereHas('form', fn (Builder $form) => $form
                            ->whereLike('employee_name', $pattern)
                            ->orWhereLike('employee_number', $pattern)
                            ->orWhereLike('asset_tag', $pattern))
                            ->where(fn (Builder $categories) => $this->addAssetCategoryBranches($categories, $filters, $pattern, false));
                    });
                }
            })
            ->orderByDesc('id');

        $page = $query->paginate($filters['per_page'] ?? 10, ['*'], 'page', $filters['page'] ?? 1)
            ->appends($filters);

        foreach ($page->getCollection()->groupBy('asset_category') as $category => $issuances) {
            $model = AssetInventorySearch::modelForCategory($category);
            abort_unless($model, 409, 'A liability form contains an unsupported asset category.');
            $assets = $model::query()->whereKey($issuances->pluck('asset_id'))->get()->keyBy('id');
            foreach ($issuances as $issuance) {
                $issuance->setAttribute('inventoryAsset', $assets->get($issuance->asset_id));
            }
        }

        return $page;
    }

    private function addAssetCategoryBranches(Builder $query, array $filters, string $pattern, bool $searchAssets): void
    {
        foreach (AssetInventorySearch::SOURCES as $model => [$category, $type, $columns]) {
            if (isset($filters['category']) && $filters['category'] !== $category) {
                continue;
            }

            $query->orWhere(function (Builder $categoryQuery) use ($model, $category, $type, $columns, $pattern, $searchAssets) {
                $categoryQuery->where('asset_category', $category)
                    ->whereIn('asset_id', $model::query()
                        ->when($searchAssets, function (Builder $assetQuery) use ($type, $columns, $pattern) {
                            $assetQuery->where(function (Builder $assetSearch) use ($type, $columns, $pattern) {
                                $searchColumns = array_unique(array_merge(
                                    ['asset_tag', 'serial_number', $type],
                                    array_intersect(['name', 'brand', 'model', 'description', 'station'], $columns),
                                ));
                                $grammar = $assetSearch->getQuery()->getGrammar();
                                foreach ($searchColumns as $column) {
                                    $assetSearch->orWhereRaw($grammar->wrap($column)." LIKE ? ESCAPE '!'", [$pattern]);
                                }
                            });
                        })->select('id'));
            });
        }
    }

    public function paginateReturns(array $filters): LengthAwarePaginator
    {
        $this->ensureReturnLedgerReady();
        $query = AssetReturn::query()
            ->with(['issuance.form:id,uuid,employee_name,employee_number', 'recordedBy:id,name', 'inspectedBy:id,name'])
            ->when(isset($filters['status']), fn (Builder $returns) => $returns->where('status', $filters['status']))
            ->when(isset($filters['reason']), fn (Builder $returns) => $returns->where('reason', $filters['reason']))
            ->when(isset($filters['condition']), fn (Builder $returns) => $returns->where('condition', $filters['condition']));
        $term = trim($filters['search'] ?? '');
        if ($term !== '') {
            $query->where(function (Builder $returns) use ($term) {
                $returns->whereLike('reason', "%{$term}%")
                    ->orWhereHas('issuance', fn (Builder $issuance) => $issuance
                        ->whereLike('asset_tag', "%{$term}%")
                        ->orWhereHas('form', fn (Builder $form) => $form
                            ->whereLike('employee_name', "%{$term}%")
                            ->orWhereLike('employee_number', "%{$term}%")));
            });
        }

        return $query->latest('id')->paginate($filters['per_page'] ?? 10, ['*'], 'page', $filters['page'] ?? 1)
            ->appends($filters);
    }

    public function record(User $actor, array $values): AssetReturn
    {
        $this->ensureReturnLedgerReady();
        $category = $values['assetCategory'];
        $model = AssetInventorySearch::modelForCategory($category);
        abort_unless($model, 422, 'Select a supported asset category.');

        return DB::transaction(function () use ($actor, $values, $category, $model) {
            $asset = $model::query()->where('uuid', $values['assetUuid'])->lockForUpdate()->first();
            if (! $asset) {
                throw ValidationException::withMessages([
                    'assetUuid' => 'The selected asset no longer exists. Search again and select a currently issued asset.',
                ]);
            }

            $issuance = AssetLiabilityFormAsset::held()
                ->where('asset_category', $category)->where('asset_id', $asset->getKey())
                ->whereHas('form', fn (Builder $form) => $form->where('uuid', $values['liabilityFormUuid']))
                ->with('form')->latest('id')->lockForUpdate()->first();
            if (! $issuance || ! $this->matchesIssuedInventory($category, $asset, $issuance->form->employee_name)) {
                throw ValidationException::withMessages([
                    'assetUuid' => 'No active liability form matches this issued asset. Record a liability form before processing its return.',
                ]);
            }

            $assetReturn = AssetReturn::create([
                'uuid' => (string) Str::uuid(),
                'asset_liability_form_asset_id' => $issuance->getKey(),
                'reason' => $values['reason'],
                'condition' => $values['condition'],
                'notes' => $values['notes'] ?? null,
                'status' => AssetReturn::PENDING_INSPECTION,
                'recorded_by' => $actor->getKey(),
            ]);
            $this->markPendingInspection($category, $asset);

            return $assetReturn->load(['issuance.form', 'recordedBy', 'inspectedBy']);
        }, 3);
    }

    public function inspect(AssetReturn $assetReturn, User $actor, string $disposition, ?string $inspectionNotes): AssetReturn
    {
        $this->ensureReturnLedgerReady();

        return DB::transaction(function () use ($assetReturn, $actor, $disposition, $inspectionNotes) {
            $locked = AssetReturn::lockForUpdate()->findOrFail($assetReturn->getKey());
            abort_unless($locked->status === AssetReturn::PENDING_INSPECTION, 409, 'This return has already been inspected.');
            $issuance = AssetLiabilityFormAsset::lockForUpdate()->findOrFail($locked->asset_liability_form_asset_id);
            $category = $issuance->asset_category;
            $model = AssetInventorySearch::modelForCategory($category);
            abort_unless($model, 409, 'This return refers to an unsupported asset category.');
            $asset = $model::withTrashed()->lockForUpdate()->find($issuance->asset_id);
            abort_unless($asset && ! $asset->trashed(), 409, 'The returned inventory asset is no longer available for inspection.');

            $restock = $disposition === 'restock';
            $this->completeInspection($category, $asset, $locked->condition, $restock);
            $locked->update([
                'status' => $restock ? AssetReturn::RESTOCKED : AssetReturn::FOR_DISPOSAL,
                'inspected_by' => $actor->getKey(),
                'inspection_notes' => $inspectionNotes,
                'inspected_at' => now(),
            ]);

            return $locked->load(['issuance.form', 'recordedBy', 'inspectedBy']);
        }, 3);
    }

    private function markPendingInspection(string $category, Model $asset): void
    {
        match ($category) {
            'devices', 'monitors' => $asset->update([
                'availability' => 'Unavailable', 'issued_to' => null, 'received_by' => null,
            ]),
            'other_assets' => $asset->update(['status' => 'In Maintenance', 'assigned_to' => null]),
            'system_units' => $asset->update(['status' => 'Maintenance']),
            'parts', 'peripherals' => null,
        };
    }

    private function completeInspection(string $category, Model $asset, string $condition, bool $restock): void
    {
        match ($category) {
            'devices' => $asset->update([
                'availability' => $restock ? 'Available' : 'Unavailable',
                'status' => $restock ? 'Working' : 'Defective',
                'condition' => $condition,
            ]),
            'monitors' => $asset->update([
                'availability' => $restock ? 'Available' : 'Unavailable',
                'status' => $restock ? 'Available' : 'Out of Service',
                'condition' => $condition,
            ]),
            'other_assets' => $asset->update([
                'status' => $restock ? 'Available' : 'Retired',
                'condition' => $condition,
            ]),
            'system_units' => $asset->update([
                'status' => $restock ? 'Available' : 'Retired',
                'condition' => $condition,
            ]),
            'parts', 'peripherals' => $restock ? $asset->increment('quantity') : null,
        };
    }

    private function matchesIssuedInventory(string $category, Model $asset, string $employeeName): bool
    {
        return match ($category) {
            'devices', 'monitors' => $asset->availability === 'Assigned'
                && strcasecmp(trim((string) $asset->issued_to), trim($employeeName)) === 0,
            'other_assets' => strcasecmp(trim((string) $asset->assigned_to), trim($employeeName)) === 0,
            'system_units' => $asset->status === 'Assigned',
            'parts', 'peripherals' => true,
        };
    }

    private function ensureReturnLedgerReady(): void
    {
        abort_unless(AssetLiabilityFormAsset::returnLedgerReady(), 409,
            'Device Returns are unavailable until the liability and return database updates are applied. Ask your administrator to run the pending migrations, then reload.');
    }
}
