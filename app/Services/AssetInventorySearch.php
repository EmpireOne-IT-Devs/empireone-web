<?php

namespace App\Services;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Models\Location;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

class AssetInventorySearch
{
    public const SOURCES = [
        AssetDevice::class => ['devices', 'device_type', ['brand', 'model', 'availability', 'issued_to', 'received_by']],
        AssetMonitor::class => ['monitors', 'monitor_type', ['brand', 'model', 'availability', 'issued_to', 'received_by']],
        AssetPeripheral::class => ['peripherals', 'peripheral_type', ['brand', 'model', 'quantity', 'description']],
        AssetPart::class => ['parts', 'part_type', ['name', 'brand', 'quantity']],
        AssetOtherAsset::class => ['other_assets', 'category', ['name', 'assigned_to']],
        AssetSystemUnit::class => ['system_units', 'system_type', ['name', 'station']],
    ];

    public static function modelForCategory(string $category): ?string
    {
        foreach (self::SOURCES as $model => [$key]) {
            if ($key === $category) {
                return $model;
            }
        }

        return null;
    }

    public static function categoryForModel(string $model): ?string
    {
        return self::SOURCES[$model][0] ?? null;
    }

    public function attachCurrentRecipients(Collection $assets, string $category): void
    {
        if (! in_array($category, ['parts', 'peripherals', 'system_units'], true)) {
            return;
        }

        $inventoryItems = $assets->map(fn ($asset) => (object) [
            'asset_id' => $asset->getKey(),
            'inventory_category' => $category,
            'status' => $asset->getAttribute('status'),
            'issued_to' => null,
            'received_by' => null,
        ]);
        $this->populateCurrentRecipients($inventoryItems);

        foreach ($assets as $key => $asset) {
            $asset->setAttribute('issued_to', $inventoryItems->get($key)->issued_to);
        }
    }

    public function paginate(array $filters): LengthAwarePaginator
    {
        $category = $filters['category'] ?? null;
        $search = trim($filters['search'] ?? '');
        $pattern = '%'.strtr($search, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
        $union = null;

        foreach (self::SOURCES as $model => [$key, $type, $columns]) {
            if ($category !== null && $category !== $key) {
                continue;
            }

            $query = $model::query()->select([
                'id as asset_id', 'uuid', 'asset_tag', 'serial_number', 'status', 'condition',
            ]);
            $key === 'system_units' ? $query->selectRaw('NULL as price') : $query->addSelect('price');
            $query->addSelect('purchase_date', 'created_at', $type.' as asset_type')
                ->selectRaw('? as inventory_category', [$key]);

            foreach (['name', 'brand', 'model', 'availability', 'issued_to', 'received_by', 'quantity'] as $field) {
                if (in_array($field, $columns, true)) {
                    $query->addSelect($field);
                } elseif ($field === 'issued_to' && in_array('assigned_to', $columns, true)) {
                    $query->addSelect('assigned_to as issued_to');
                } else {
                    $query->selectRaw("NULL as {$field}");
                }
            }
            $query->addSelect('location_id');

            if ($search !== '') {
                $searchColumns = array_merge(['asset_tag', 'serial_number', $type],
                    array_intersect(['name', 'brand', 'model', 'description', 'issued_to', 'assigned_to', 'station'], $columns));
                $query->where(function ($query) use ($pattern, $searchColumns) {
                    $grammar = $query->getQuery()->getGrammar();
                    foreach ($searchColumns as $field) {
                        $query->orWhereRaw($grammar->wrap($field)." LIKE ? ESCAPE '!'", [$pattern]);
                    }
                });
            }

            if (isset($filters['status'])) {
                $query->where('status', $filters['status']);
            }
            if (isset($filters['availability'])) {
                in_array('availability', $columns, true)
                    ? $query->where('availability', $filters['availability'])
                    : $query->whereRaw('1 = 0');
            }
            if (isset($filters['device_type'])) {
                $key === 'devices'
                    ? $query->where('device_type', $filters['device_type'])
                    : $query->whereRaw('1 = 0');
            }
            if (($filters['location'] ?? null) === 'unassigned') {
                $query->whereNull('location_id');
            } elseif (isset($filters['location'])) {
                $query->where('location_id', $filters['location']);
            }

            $branch = $query->toBase();
            $union = $union === null ? $branch : $union->unionAll($branch);
        }

        $inventory = $union->getConnection()->query()->fromSub($union, 'inventory')
            ->orderByDesc('created_at')->orderBy('inventory_category')->orderBy('uuid')
            ->paginate($filters['per_page'] ?? 10, ['*'], 'page', $filters['page'] ?? 1)
            ->appends($filters);

        $locationNames = Location::query()
            ->whereIn('id', $inventory->getCollection()->pluck('location_id')->filter()->unique())
            ->pluck('name', 'id');
        foreach ($inventory->getCollection() as $item) {
            $item->location_name = $locationNames->get($item->location_id);
        }

        foreach ($inventory->getCollection()->groupBy('inventory_category') as $category => $items) {
            $model = self::modelForCategory($category);
            if ($model === null) {
                continue;
            }
            $assets = $model::query()->whereKey($items->pluck('asset_id'))->get()->keyBy('id');
            $assetModels = $assets->values();
            app(AssetUsageGuard::class)->attachProtection($assetModels);
            foreach ($items as $item) {
                $asset = $assets->get($item->asset_id);
                if ($asset) {
                    $item->lifecycle_lock = $asset->getAttribute('lifecycle_lock');
                }
            }
        }

        $this->populateCurrentRecipients($inventory->getCollection());

        return $inventory;
    }

    private function populateCurrentRecipients(Collection $inventory): void
    {
        $stockItems = $inventory->whereIn('inventory_category', ['parts', 'peripherals']);
        $paperItems = AssetLiabilityFormAsset::tableExists()
            ? $inventory->whereIn('inventory_category', ['parts', 'peripherals', 'system_units'])
            : collect();
        if ($stockItems->isEmpty() && $paperItems->isEmpty()) {
            return;
        }

        $recipients = [];
        if (AssetLiabilityFormAsset::returnLedgerReady()) {
            $heldItems = $stockItems->concat($paperItems)->unique(fn ($item) => $item->inventory_category.':'.$item->asset_id);
            if ($heldItems->isNotEmpty()) {
                $issuances = AssetLiabilityFormAsset::held()
                    ->where(function (Builder $links) use ($heldItems) {
                        foreach ($heldItems->groupBy('inventory_category') as $category => $items) {
                            $links->orWhere(fn (Builder $assets) => $assets->where('asset_category', $category)
                                ->whereIn('asset_id', $items->pluck('asset_id')));
                        }
                    })
                    ->with('form:id,employee_name')
                    ->orderBy('id')
                    ->get(['id', 'asset_category', 'asset_id', 'liability_form_id']);
                foreach ($issuances as $issuance) {
                    $key = $issuance->asset_category.':'.$issuance->asset_id;
                    if ($issuance->asset_category === 'system_units') {
                        $recipients[$key] = [$issuance->form->employee_name];
                    } else {
                        $recipients[$key][] = $issuance->form->employee_name;
                    }
                }
            }
        } else {
            if ($stockItems->isNotEmpty()) {
                $issuances = AssetItemRequest::query()
                    ->join('asset_liability_forms as liability', 'liability.item_request_id', '=', 'asset_item_requests.id')
                    ->where('asset_item_requests.status', AssetItemRequest::ISSUED)
                    ->where('liability.status', AssetLiabilityForm::ACKNOWLEDGED)
                    ->where('liability.source', 'digital')
                    ->where(function (Builder $requests) use ($stockItems) {
                        foreach ($stockItems->groupBy('inventory_category') as $category => $items) {
                            $requests->orWhere(fn (Builder $assets) => $assets->where('asset_item_requests.asset_type', $category)
                                ->whereIn('asset_item_requests.asset_id', $items->pluck('asset_id')));
                        }
                    })
                    ->get(['asset_item_requests.asset_type', 'asset_item_requests.asset_id', 'liability.employee_name']);
                foreach ($issuances as $issuance) {
                    $recipients[$issuance->asset_type.':'.$issuance->asset_id][] = $issuance->employee_name;
                }
            }

            if ($paperItems->isNotEmpty()) {
                $paperIssuances = AssetLiabilityFormAsset::query()
                    ->join('asset_liability_forms as liability', 'liability.id', '=', 'asset_liability_form_assets.liability_form_id')
                    ->where('liability.status', AssetLiabilityForm::ACKNOWLEDGED)
                    ->where('liability.source', AssetLiabilityForm::SOURCE_PAPER)
                    ->where(function (Builder $links) use ($paperItems) {
                        foreach ($paperItems->groupBy('inventory_category') as $category => $items) {
                            $links->orWhere(fn (Builder $assets) => $assets->where('asset_liability_form_assets.asset_category', $category)
                                ->whereIn('asset_liability_form_assets.asset_id', $items->pluck('asset_id')));
                        }
                    })
                    ->orderBy('asset_liability_form_assets.id')
                    ->get(['asset_liability_form_assets.asset_category', 'asset_liability_form_assets.asset_id', 'liability.employee_name']);
                foreach ($paperIssuances as $issuance) {
                    $key = $issuance->asset_category.':'.$issuance->asset_id;
                    if ($issuance->asset_category === 'system_units') {
                        $recipients[$key] = [$issuance->employee_name];
                    } else {
                        $recipients[$key][] = $issuance->employee_name;
                    }
                }
            }
        }

        foreach ($inventory->whereIn('inventory_category', ['parts', 'peripherals', 'system_units']) as $item) {
            // An available system unit was returned, so earlier paper records no longer name its holder.
            if ($item->inventory_category === 'system_units' && $item->status === 'Available') {
                continue;
            }
            $names = collect($recipients[$item->inventory_category.':'.$item->asset_id] ?? [])->unique()->sort();
            $item->issued_to = $names->isEmpty() ? null : $names->implode(', ');
            $item->received_by = $item->issued_to;
        }
    }
}
