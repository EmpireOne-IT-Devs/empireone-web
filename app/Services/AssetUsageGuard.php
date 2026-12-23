<?php

namespace App\Services;

use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetReturn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AssetUsageGuard
{
    public const NON_ISSUABLE_STATUSES = [
        'Defective', 'For Repair', 'In Maintenance', 'Maintenance', 'Out of Service', 'Retired', 'Inactive',
    ];

    /**
     * A liability form stores a copy of the asset. Acknowledgment fails if the asset no longer matches it.
     */
    public function ensureEditable(Model $asset, array $attributes = []): void
    {
        $this->ensureNoPendingReturn($asset);
        $request = $this->reservation($asset);
        $awaiting = $request && $request->status === AssetItemRequest::APPROVED
            && $request->liabilityForm()->where('status', AssetLiabilityForm::PENDING)->exists();

        abort_if($awaiting, 409, "This asset is waiting for acknowledgment on item request {$request?->item_request_id}. "
            .'It can be edited after the liability form is acknowledged or voided.');

        $attributes = $this->normalizeAttributes($attributes);
        $state = $this->state($asset);
        $protected = $this->protectedFields($asset, $state);
        foreach ($protected as $field => $column) {
            if (array_key_exists($field, $attributes)
                && ! $this->sameValue($attributes[$field], $asset->getAttribute($column))) {
                throw ValidationException::withMessages([
                    $field => 'This field cannot be changed while the asset is assigned or otherwise protected.',
                ]);
            }
        }

        if ($state['for_disposal']) {
            $this->rejectChanges($asset, $attributes, [
                'status', 'availability', 'issued_to', 'received_by', 'assigned_to', 'quantity',
            ], 'This asset is awaiting formal disposal approval and cannot be reactivated or reassigned.');
        }

        if ($state['non_issuable']) {
            $this->rejectIssuanceEligibilityChanges($asset, $attributes);
        }
    }

    public function ensureDeletable(Model $asset): void
    {
        $this->ensureNoPendingReturn($asset);
        $this->ensureNotHeld($asset);
        $request = $this->reservation($asset);

        abort_if($request !== null, 409, "This asset is reserved by item request {$request?->item_request_id}. "
            .'It can be deleted after that request is rejected, voided or issued.');

        if ($this->state($asset)['delete_locked']) {
            abort(409, 'This asset is assigned, awaiting disposal approval, or otherwise protected and cannot be deleted.');
        }
    }

    public function protectionState(Model $asset): array
    {
        return $this->protectionStates(collect([$asset]))[$this->assetKey($asset)];
    }

    public function attachProtection(Collection $assets): void
    {
        $states = $this->protectionStates($assets);
        foreach ($assets as $asset) {
            $asset->setAttribute('lifecycle_lock', $states[$this->assetKey($asset)] ?? null);
        }
    }

    public function protectionStates(Collection $assets): array
    {
        $result = [];
        foreach ($assets->groupBy(fn (Model $asset) => AssetInventorySearch::categoryForModel($asset::class)) as $category => $group) {
            if ($category === '') {
                continue;
            }

            $ids = $group->map(fn (Model $asset) => $asset->getKey())->unique()->values();
            $heldImports = $group->filter(fn (Model $asset) => $asset->getAttribute('import_hold'));
            $availableImports = $heldImports->isEmpty() ? [] : self::availableImports($heldImports->first()->newQuery(), $category)
                ->whereKey($heldImports->pluck('id'))->pluck('id')->flip()->all();
            $returnStatuses = collect();
            if ((new AssetReturn)->getConnection()->getSchemaBuilder()->hasTable('asset_returns')
                && AssetLiabilityFormAsset::tableExists()) {
                $returnStatuses = DB::table('asset_returns')
                    ->join('asset_liability_form_assets', 'asset_liability_form_assets.id', '=', 'asset_returns.asset_liability_form_asset_id')
                    ->where('asset_liability_form_assets.asset_category', $category)
                    ->whereIn('asset_liability_form_assets.asset_id', $ids)
                    ->whereIn('asset_returns.status', [AssetReturn::PENDING_INSPECTION, AssetReturn::FOR_DISPOSAL])
                    ->get(['asset_liability_form_assets.asset_id', 'asset_returns.status'])
                    ->groupBy('asset_id');
            }

            $heldIds = AssetLiabilityFormAsset::tableExists()
                ? AssetLiabilityFormAsset::held()->where('asset_category', $category)
                    ->whereIn('asset_id', $ids)->pluck('asset_id')->all()
                : [];
            $requestTableExists = (new AssetItemRequest)->getConnection()->getSchemaBuilder()
                ->hasTable((new AssetItemRequest)->getTable());
            $reservationType = $requestTableExists ? array_search(
                AssetInventorySearch::modelForCategory($category),
                AssetItemRequest::ASSETS,
                true,
            ) : false;
            $reservations = $reservationType === false
                ? collect()
                : AssetItemRequest::query()->where('asset_type', $reservationType)
                    ->whereIn('asset_id', $ids)->where('reservation_active', true)
                    ->get(['id', 'asset_id', 'status'])->keyBy('asset_id');
            $formsTableExists = (new AssetLiabilityForm)->getConnection()->getSchemaBuilder()
                ->hasTable((new AssetLiabilityForm)->getTable());
            $awaitingAcknowledgmentIds = ! $formsTableExists
                || $reservations->where('status', AssetItemRequest::APPROVED)->isEmpty()
                ? []
                : AssetLiabilityForm::query()
                    ->whereIn('item_request_id', $reservations->where('status', AssetItemRequest::APPROVED)->pluck('id'))
                    ->where('status', AssetLiabilityForm::PENDING)
                    ->pluck('item_request_id')->all();

            foreach ($group as $asset) {
                $statuses = $returnStatuses->get($asset->getKey(), collect())->pluck('status');
                $pendingInspection = $statuses->contains(AssetReturn::PENDING_INSPECTION);
                $forDisposal = $statuses->contains(AssetReturn::FOR_DISPOSAL);
                $held = collect($heldIds)->contains(fn ($id) => (string) $id === (string) $asset->getKey());
                $assignmentMarker = $this->hasAssignmentMarker($asset);
                $assigned = $held || $assignmentMarker;
                $legacyAssigned = $category === 'system_units'
                    && $asset->getAttribute('status') === 'Assigned' && ! $held;
                $nonIssuable = $forDisposal || in_array($asset->status, self::NON_ISSUABLE_STATUSES, true)
                    || ($asset->getAttribute('import_hold') && ! isset($availableImports[$asset->getKey()]));
                $state = [
                    'pending_inspection' => $pendingInspection,
                    'for_disposal' => $forDisposal,
                    'assigned' => $assigned,
                    'legacy_assigned' => $legacyAssigned,
                    'non_issuable' => $nonIssuable,
                    'delete_locked' => $pendingInspection || $nonIssuable || $assigned || $legacyAssigned,
                ];
                $reservation = $reservations->get($asset->getKey());
                $awaitingAcknowledgment = $reservation
                    && $reservation->status === AssetItemRequest::APPROVED
                    && in_array($reservation->id, $awaitingAcknowledgmentIds, true);

                $result[$this->assetKey($asset)] = [
                    'requestStatus' => $this->requestStatus($asset, $category, $state, $reservation !== null),
                    'lockedFields' => array_keys($this->protectedFields($asset, $state)),
                    'message' => $pendingInspection
                        ? 'This asset is awaiting return inspection.'
                        : ($forDisposal
                            ? 'This asset is flagged for disposal review and remains company-owned pending formal approval.'
                            : ($legacyAssigned
                                ? 'This legacy System Unit assignment is preserved pending inventory reconciliation.'
                                : ($assigned
                                    ? 'This asset is assigned. Return and inspection are required before reassignment.'
                                    : ($nonIssuable ? 'This asset is not eligible for issuance.' : null)))),
                    'canDelete' => ! $state['delete_locked'] && $reservation === null,
                    'canEdit' => ! $pendingInspection && ! $legacyAssigned && ! $awaitingAcknowledgment,
                ];
            }
        }

        return $result;
    }

    private function requestStatus(Model $asset, string $category, array $state, bool $reserved): string
    {
        // A liability for one unit of bulk stock does not consume the remaining units.
        $stock = in_array($category, ['parts', 'peripherals'], true);
        $remainingStock = $stock && $asset->quantity > 0 && ! $asset->imported_at;

        return match (true) {
            $state['pending_inspection'] && ! $remainingStock => 'Pending inspection',
            $state['for_disposal'] && ! $remainingStock => 'For disposal',
            in_array($asset->status, self::NON_ISSUABLE_STATUSES, true) => $asset->status,
            $state['assigned'] && ! $remainingStock => 'Already issued',
            $reserved => 'Reserved',
            $stock && $asset->quantity < 1 => 'Out of stock',
            $state['non_issuable'] => 'On hold',
            in_array($category, ['devices', 'monitors'], true) && $asset->availability !== 'Available' => 'Unavailable',
            $category === 'other_assets' && $asset->status !== 'Available' => 'Unavailable',
            ! isset(AssetItemRequest::ASSETS[$category]) => 'Paper form only',
            default => 'Available',
        };
    }

    private function reservation(Model $asset): ?AssetItemRequest
    {
        $type = array_search($asset::class, AssetItemRequest::ASSETS, true);
        if ($type === false || ! (new AssetItemRequest)->getConnection()->getSchemaBuilder()
            ->hasTable((new AssetItemRequest)->getTable())) {
            return null;
        }

        return AssetItemRequest::where('asset_type', $type)->where('asset_id', $asset->getKey())
            ->where('reservation_active', true)->first();
    }

    private function ensureNoPendingReturn(Model $asset): void
    {
        if (! AssetReturn::query()->getConnection()->getSchemaBuilder()->hasTable('asset_returns')) {
            return;
        }
        $category = AssetInventorySearch::categoryForModel($asset::class);
        if ($category === null) {
            return;
        }

        $pending = AssetReturn::query()->where('status', AssetReturn::PENDING_INSPECTION)
            ->whereHas('issuance', fn ($issuance) => $issuance
                ->where('asset_category', $category)->where('asset_id', $asset->getKey()))
            ->exists();
        abort_if($pending, 409, 'This asset cannot be edited or deleted until its return inspection is complete.');
    }

    private function ensureNotHeld(Model $asset): void
    {
        $category = AssetInventorySearch::categoryForModel($asset::class);
        if ($category === null || ! AssetLiabilityFormAsset::tableExists()) {
            return;
        }

        $held = AssetLiabilityFormAsset::held()
            ->where('asset_category', $category)->where('asset_id', $asset->getKey())->exists();
        abort_if($held, 409, 'This asset is currently issued and cannot be deleted until its return is completed.');
    }

    private function state(Model $asset): array
    {
        $category = AssetInventorySearch::categoryForModel($asset::class);
        $pendingInspection = $this->hasReturnStatus($asset, AssetReturn::PENDING_INSPECTION);
        $forDisposal = $this->hasReturnStatus($asset, AssetReturn::FOR_DISPOSAL);
        $assignmentMarker = $this->hasAssignmentMarker($asset);
        $held = ! $assignmentMarker && $category !== null && AssetLiabilityFormAsset::tableExists()
            && AssetLiabilityFormAsset::held()
                ->where('asset_category', $category)->where('asset_id', $asset->getKey())->exists();
        $assigned = $held || $assignmentMarker;
        $legacyAssigned = $category === 'system_units'
            && $asset->getAttribute('status') === 'Assigned' && ! $held;
        $nonIssuable = $forDisposal || self::hasNonIssuableStatus($asset);

        return [
            'pending_inspection' => $pendingInspection,
            'for_disposal' => $forDisposal,
            'assigned' => $assigned,
            'legacy_assigned' => $legacyAssigned,
            'non_issuable' => $nonIssuable,
            'delete_locked' => $pendingInspection || $nonIssuable || $assigned || $legacyAssigned,
        ];
    }

    private function protectedFields(Model $asset, array $state): array
    {
        $placementFields = [
            'siteId' => 'site_id',
            'site_id' => 'site_id',
            'locationId' => 'location_id',
            'location_id' => 'location_id',
            'location' => 'location',
            'site' => 'site',
            'station' => 'station',
            'account' => 'account',
        ];
        $fields = [];

        if ($state['pending_inspection']) {
            $columns = array_keys($asset->getAttributes());

            return array_combine($columns, $columns) ?: [];
        }

        if ($state['legacy_assigned']) {
            $columns = array_keys($asset->getAttributes());

            return [
                ...(array_combine($columns, $columns) ?: []),
                'siteId' => 'site_id',
                'locationId' => 'location_id',
            ];
        }

        if ($state['assigned']) {
            $fields = [
                ...$placementFields,
                ...$fields,
                'asset_tag' => 'asset_tag',
                'serial_number' => 'serial_number',
                'condition' => 'condition',
                ...match (AssetInventorySearch::categoryForModel($asset::class)) {
                    'devices', 'monitors' => [
                        'status' => 'status',
                        'availability' => 'availability',
                        'issued_to' => 'issued_to',
                        'received_by' => 'received_by',
                    ],
                    'other_assets' => ['status' => 'status', 'assigned_to' => 'assigned_to'],
                    'system_units' => ['status' => 'status'],
                    'parts', 'peripherals' => ['status' => 'status', 'quantity' => 'quantity'],
                    default => [],
                },
            ];
        }

        if ($state['for_disposal']) {
            $fields = [
                ...$placementFields,
                ...$fields,
                'status' => 'status',
                'availability' => 'availability',
                'issued_to' => 'issued_to',
                'received_by' => 'received_by',
                'assigned_to' => 'assigned_to',
                'quantity' => 'quantity',
            ];
        }

        return array_filter($fields, fn ($column) => $column !== null
            && array_key_exists($column, $asset->getAttributes()));
    }

    private function hasReturnStatus(Model $asset, string $status): bool
    {
        if (! (new AssetReturn)->getConnection()->getSchemaBuilder()->hasTable('asset_returns')) {
            return false;
        }

        $category = AssetInventorySearch::categoryForModel($asset::class);

        return $category !== null && AssetReturn::query()
            ->where('status', $status)
            ->whereHas('issuance', fn ($issuance) => $issuance
                ->where('asset_category', $category)->where('asset_id', $asset->getKey()))
            ->exists();
    }

    private function hasAssignmentMarker(Model $asset): bool
    {
        return in_array((string) $asset->getAttribute('status'), ['Assigned', 'Deployed'], true)
            || $asset->getAttribute('availability') === 'Assigned'
            || filled($asset->getAttribute('assigned_to'))
            || filled($asset->getAttribute('issued_to'));
    }

    /**
     * Only an old account hold can lapse automatically. Unknown holds, damage,
     * issuance notes and unresolved returns still require reconciliation.
     */
    private static function availableImports(Builder $query, string $category): Builder
    {
        $grammar = $query->getQuery()->getGrammar();
        $sourceStatus = $grammar->wrap('import_source->status');
        $sourceAccount = $grammar->wrap('import_source->account');
        $sourceAvailability = $grammar->wrap('import_source->availability');
        $query->where('import_hold', true)
            ->where(fn (Builder $q) => $q->whereNull('account')->orWhereRaw("LOWER(TRIM(account)) IN ('', 'stock')")
                ->orWhere(fn (Builder $available) => $available->whereRaw("LOWER(TRIM(account)) = 'available'")
                    ->whereRaw("LOWER(TRIM($sourceStatus)) = 'available'")))
            ->whereIn(DB::raw("LOWER(TRIM($sourceStatus))"), AssetImportClassifier::SERVICEABLE_STOCK_STATUSES)
            ->whereNull('import_source->assignment_requested')
            ->whereNull('import_source->notes')
            ->whereNull('import_source->extra_notes')
            ->where(fn (Builder $q) => $q->whereNull('import_source->availability')
                ->orWhereRaw("LOWER(TRIM($sourceAvailability)) IN ('', 'available')")
                // An imported account assignment is history once the current account is cleared.
                ->orWhere(fn (Builder $previous) => $previous
                    ->whereRaw("LOWER(TRIM($sourceAvailability)) = 'assigned'")
                    ->whereNotNull('import_source->account')
                    ->whereRaw("LOWER(TRIM($sourceAccount)) NOT IN ('', 'stock', 'available', 'n/a', 'none')")));

        match ($category) {
            'devices', 'monitors' => $query->where('availability', 'Available')
                ->whereIn('status', ['Available', 'Working', 'New'])
                ->where(fn (Builder $q) => $q->whereNull('issued_to')->orWhere('issued_to', ''))
                ->where(fn (Builder $q) => $q->whereNull('received_by')->orWhere('received_by', '')),
            'parts', 'peripherals' => $query->where('quantity', '>', 0)->whereIn('status', ['Working', 'New', 'Active']),
            'other_assets' => $query->where('status', 'Available')
                ->where(fn (Builder $q) => $q->whereNull('assigned_to')->orWhere('assigned_to', '')),
            'system_units' => $query->where('status', 'Available'),
        };

        if (AssetLiabilityFormAsset::tableExists()) {
            $links = AssetLiabilityFormAsset::query()->where('asset_category', $category)
                ->whereColumn('asset_id', $query->getModel()->qualifyColumn('id'));
            $query->whereNotExists((clone $links)->held()->selectRaw('1')->toBase());
            if (AssetLiabilityFormAsset::returnLedgerReady()) {
                $query->whereNotExists($links->whereHas('assetReturn', fn (Builder $returns) =>
                    $returns->whereIn('status', [AssetReturn::PENDING_INSPECTION, AssetReturn::FOR_DISPOSAL])
                )->selectRaw('1')->toBase());
            }
        }

        return $query;
    }

    public static function applyIssuanceFilter(Builder $query, string $category): Builder
    {
        return $query->whereNotIn('status', self::NON_ISSUABLE_STATUSES)
            ->where(fn (Builder $q) => $q->where('import_hold', false)
                ->orWhere(fn (Builder $held) => self::availableImports($held, $category)));
    }

    public static function hasNonIssuableStatus(Model $asset): bool
    {
        if (in_array($asset->getAttribute('status'), self::NON_ISSUABLE_STATUSES, true)) {
            return true;
        }
        if (! $asset->getAttribute('import_hold')) {
            return false;
        }
        $category = AssetInventorySearch::categoryForModel($asset::class);

        return ! $category || ! $asset->exists
            || ! self::availableImports($asset->newQuery(), $category)->whereKey($asset->getKey())->exists();
    }

    private function rejectIssuanceEligibilityChanges(Model $asset, array $attributes): void
    {
        $eligibleStatuses = ['Available', 'Working', 'Active', 'Assigned', 'Deployed'];
        foreach (['status', 'availability'] as $field) {
            if (isset($attributes[$field]) && in_array($attributes[$field], $eligibleStatuses, true)
                && ! $this->sameValue($attributes[$field], $asset->getAttribute($field))) {
                throw ValidationException::withMessages([
                    $field => 'This asset is not eligible for issuance. A separate approved repair or return process is required.',
                ]);
            }
        }
    }

    private function rejectChanges(Model $asset, array $attributes, array $fields, string $message): void
    {
        foreach ($fields as $field) {
            if (array_key_exists($field, $attributes)
                && ! $this->sameValue($attributes[$field], $asset->getAttribute($field))) {
                throw ValidationException::withMessages([$field => $message]);
            }
        }
    }

    private function sameValue(mixed $submitted, mixed $current): bool
    {
        if (($submitted === '' || $submitted === null) && ($current === '' || $current === null)) {
            return true;
        }
        if (is_numeric($submitted) && is_numeric($current)) {
            return (float) $submitted === (float) $current;
        }

        return (string) $submitted === (string) $current;
    }

    private function normalizeAttributes(array $attributes): array
    {
        foreach (['siteId' => 'site_id', 'locationId' => 'location_id'] as $input => $column) {
            if (array_key_exists($input, $attributes)) {
                $attributes[$column] = $attributes[$input];
            }
        }

        return $attributes;
    }

    private function assetKey(Model $asset): string
    {
        return $asset::class.':'.$asset->getKey();
    }
}
