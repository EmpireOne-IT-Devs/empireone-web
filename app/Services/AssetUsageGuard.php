<?php

namespace App\Services;

use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetReturn;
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
                $nonIssuable = $forDisposal || self::hasNonIssuableStatus($asset);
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

    public static function hasNonIssuableStatus(Model $asset): bool
    {
        return $asset->getAttribute('import_hold')
            || in_array($asset->getAttribute('status'), self::NON_ISSUABLE_STATUSES, true);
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
