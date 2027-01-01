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
use App\Models\AssetInventory\AssetPurchaseRequest;
use App\Models\AssetInventory\AssetReturn;
use App\Models\AssetInventory\AssetSystemUnit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AssetDashboardService
{
    private string $base = '/accounts/administrator/asset_inventory/';

    private const CLASSES = ['available', 'attention', 'assigned', 'inspection', 'disposal'];

    public function summary(?string $location = null, bool $includeLiability = true, string $area = 'administrator'): array
    {
        $this->base = '/accounts/'.$area.'/asset_inventory/';
        abort_unless(AssetLiabilityFormAsset::returnLedgerReady(), 409,
            'Asset valuation is unavailable because the issuance and return records cannot be verified.');

        $categories = [
            'monitors' => ['Monitors', AssetMonitor::class, 'monitors', false, ['For Repair', 'Out of Service']],
            'system_units' => ['System Units', AssetSystemUnit::class, 'system_unit', false, ['Maintenance']],
            'peripherals' => ['Peripherals', AssetPeripheral::class, 'peripherals', true, ['Defective', 'For Repair']],
            'devices' => ['Devices', AssetDevice::class, 'devices', false, ['For Repair', 'Defective']],
            'parts' => ['Parts & Accessories', AssetPart::class, 'parts_and_accessories', true, ['For Repair', 'Defective']],
            'other_assets' => ['Other Assets', AssetOtherAsset::class, 'other_assets', false, ['In Maintenance']],
        ];
        $distribution = [];
        $alerts = [];
        $activity = collect();
        $totals = array_fill_keys([
            'value', 'stockValue', 'issuedStockValue', 'assignedValue', 'unassignedValue', 'attentionValue',
            'pendingInspectionValue', 'pendingDisposalValue', 'missingPrices', 'ownedUnits', 'pricedUnits', 'legacyAssigned',
        ], 0);

        foreach ($categories as $key => [$label, $model, $path, $stock, $repairStatuses]) {
            $aggregate = $this->valuation($key, $model, $location, $stock, $repairStatuses);
            $classValues = [];
            foreach (self::CLASSES as $class) {
                $classValues[$class] = (float) $aggregate->{$class.'_value'};
            }
            $owned = (int) $aggregate->owned;
            $priced = (int) $aggregate->priced;
            $categoryValue = $owned > 0 && $priced === 0 ? null : round(array_sum($classValues), 2);

            $totals['value'] += array_sum($classValues);
            $totals[$stock ? 'stockValue' : 'unassignedValue'] += $classValues['available'];
            $totals[$stock ? 'issuedStockValue' : 'assignedValue'] += $classValues['assigned'];
            $totals['attentionValue'] += $classValues['attention'];
            $totals['pendingInspectionValue'] += $classValues['inspection'];
            $totals['pendingDisposalValue'] += $classValues['disposal'];
            $totals['missingPrices'] += (int) $aggregate->missing_prices;
            $totals['ownedUnits'] += $owned;
            $totals['pricedUnits'] += $priced;
            $totals['legacyAssigned'] += (int) $aggregate->legacy;
            $distribution[] = [
                'key' => $key, 'label' => $label, 'count' => (int) $aggregate->units,
                'assigned' => $stock ? null : (int) $aggregate->assigned_units,
                'value' => $categoryValue, 'href' => $this->base.$path,
                'owned' => $owned,
                'issued' => $stock ? (int) $aggregate->assigned_units : null,
                'pendingInspection' => (int) $aggregate->inspection_units,
                'pendingDisposal' => (int) $aggregate->disposal_units,
                'attention' => (int) $aggregate->attention_units,
                'missingPrices' => (int) $aggregate->missing_prices,
                'legacyAssigned' => $key === 'system_units' ? (int) $aggregate->legacy : null,
            ];

            if ($stock) {
                $low = $this->forLocation(
                    $model::query()->whereColumn('quantity', '<=', 'low_stock_threshold'),
                    $location,
                )->count();
                if ($low) {
                    $alerts[] = ['label' => "$label: low or zero stock", 'count' => $low, 'href' => $this->base.$path];
                }
            }
            if ($repairStatuses) {
                $repair = $this->forLocation($model::query()->whereIn('status', $repairStatuses), $location)->count();
                if ($repair) {
                    $alerts[] = ['label' => "$label: needs attention", 'count' => $repair, 'href' => $this->base.$path];
                }
            }
            foreach ($this->forLocation(
                $model::query()->whereNotNull('created_at')->latest('created_at')->latest('id')->limit(10),
                $location,
            )->get(['uuid', 'asset_tag', 'created_at']) as $asset) {
                $activity->push([
                    'id' => $key.'-'.$asset->uuid, 'date' => $asset->created_at->toISOString(),
                    'asset' => $asset->asset_tag, 'category' => $label, 'event' => 'Added',
                    'actor' => null, 'href' => $this->base.$path,
                ]);
            }
        }

        $pendingItems = AssetItemRequest::whereIn('status', [AssetItemRequest::PENDING, AssetItemRequest::IN_PROGRESS])->count();
        $pendingPurchases = AssetPurchaseRequest::whereIn('status', [AssetPurchaseRequest::PENDING, AssetPurchaseRequest::IN_PROGRESS])->count();
        $pendingForms = $includeLiability ? AssetLiabilityForm::where('status', AssetLiabilityForm::PENDING)->count() : 0;
        foreach ([
            ['Item requests awaiting approval', $pendingItems, 'item_request'],
            ['Purchase requests awaiting approval', $pendingPurchases, 'purchase_request'],
            ['Forms awaiting acknowledgment', $pendingForms, 'liability_form'],
        ] as [$label, $count, $path]) {
            if ($count) {
                $alerts[] = ['label' => $label, 'count' => $count, 'href' => $this->base.$path];
            }
        }

        foreach (AssetItemRequest::whereNotNull('created_at')->latest('created_at')->latest('id')->limit(10)->get(['uuid', 'asset_name', 'requester_name', 'created_at']) as $item) {
            $activity->push([
                'id' => 'request-'.$item->uuid, 'date' => $item->created_at->toISOString(),
                'asset' => $item->asset_name, 'category' => 'Item request', 'event' => 'Submitted',
                'actor' => $item->requester_name, 'href' => $this->base.'item_request/'.$item->uuid,
            ]);
        }
        $steps = DB::table('asset_item_request_steps as steps')
            ->join('asset_item_requests as requests', 'steps.item_request_id', '=', 'requests.id')
            ->whereIn('steps.status', ['approved', 'rejected'])
            ->whereNotNull('steps.acted_at')
            ->orderByDesc('steps.acted_at')->orderByDesc('steps.id')->limit(10)
            ->get(['steps.id', 'steps.status', 'steps.acted_at', 'steps.approver_name', 'steps.label', 'requests.uuid', 'requests.asset_name']);
        foreach ($steps as $step) {
            $activity->push([
                'id' => 'step-'.$step->id, 'date' => Carbon::parse($step->acted_at)->toISOString(),
                'asset' => $step->asset_name, 'category' => 'Item request',
                'event' => ucfirst($step->status).' · '.$step->label,
                'actor' => $step->approver_name, 'href' => $this->base.'item_request/'.$step->uuid,
            ]);
        }
        $issued = AssetLiabilityForm::query()->with('itemRequest:id,uuid,asset_name')
            ->where('status', AssetLiabilityForm::ACKNOWLEDGED)->whereNotNull('item_request_id')
            ->whereNotNull('acknowledged_at')->latest('acknowledged_at')->latest('id')->limit(10)
            ->get(['uuid', 'item_request_id', 'acknowledged_at', 'printed_name']);
        foreach ($issued as $form) {
            if ($form->itemRequest) {
                $activity->push([
                    'id' => 'issued-'.$form->uuid, 'date' => $form->acknowledged_at->toISOString(),
                    'asset' => $form->itemRequest->asset_name, 'category' => 'Item request', 'event' => 'Issued',
                    'actor' => $form->printed_name, 'href' => $this->base.'item_request/'.$form->itemRequest->uuid,
                ]);
            }
        }

        return [
            'categories' => $distribution,
            'stations' => (int) $this->forLocation(
                AssetSystemUnit::query()->selectRaw("COUNT(DISTINCT NULLIF(LOWER(TRIM(station)), '')) as aggregate"),
                $location,
            )->value('aggregate'),
            'value' => round($totals['value'], 2),
            'stockValue' => round($totals['stockValue'], 2),
            'issuedStockValue' => round($totals['issuedStockValue'], 2),
            'assignedValue' => round($totals['assignedValue'], 2),
            'unassignedValue' => round($totals['unassignedValue'], 2),
            'attentionValue' => round($totals['attentionValue'], 2),
            'pendingInspectionValue' => round($totals['pendingInspectionValue'], 2),
            'pendingDisposalValue' => round($totals['pendingDisposalValue'], 2),
            'missingPrices' => $totals['missingPrices'],
            'ownedUnits' => $totals['ownedUnits'],
            'pricedUnits' => $totals['pricedUnits'],
            'legacyAssigned' => $totals['legacyAssigned'],
            'alerts' => $alerts,
            'activity' => $activity->sortByDesc('date')->take(10)->values()->all(),
            'updatedAt' => now()->toISOString(),
        ];
    }

    /**
     * Owned units are split into mutually exclusive classes (disposal > inspection > assigned > attention > available).
     * Stock pools own their on-hand quantity plus units still held, awaiting inspection or awaiting disposal;
     * restocked returns are already back in quantity and reservations never leave stock.
     */
    private function valuation(
        string $key, string $model, ?string $location, bool $stock, array $repairStatuses,
    ): object {
        $assignedCondition = match ($key) {
            'monitors', 'devices' => "availability = 'Assigned' OR status IN ('Assigned', 'Deployed') OR TRIM(issued_to) <> ''",
            'other_assets' => "status = 'Assigned' OR LOWER(TRIM(assigned_to)) NOT IN ('', 'available')",
            'system_units' => "status = 'Assigned'",
            'parts', 'peripherals' => null,
        };
        $placeholders = implode(', ', array_fill(0, count($repairStatuses), '?'));
        $assets = $this->forLocation($model::query(), $location)
            ->select('id', 'price')
            ->selectRaw($stock ? 'COALESCE(quantity, 0) as quantity' : '1 as quantity')
            ->selectRaw($assignedCondition ? "CASE WHEN $assignedCondition THEN 1 ELSE 0 END as assigned_marker" : '0 as assigned_marker')
            ->selectRaw($repairStatuses ? "CASE WHEN import_hold = 1 OR status IN ($placeholders) THEN 1 ELSE 0 END as needs_attention" : 'import_hold as needs_attention', $repairStatuses)
            ->toBase();
        $ledger = $assets->newQuery()->from('asset_liability_form_assets as ledger_issuances')
            ->leftJoin('asset_liability_forms as ledger_forms', 'ledger_forms.id', '=', 'ledger_issuances.liability_form_id')
            ->leftJoin('asset_returns as ledger_returns', 'ledger_returns.asset_liability_form_asset_id', '=', 'ledger_issuances.id')
            ->where('ledger_issuances.asset_category', $key)
            ->groupBy('ledger_issuances.asset_id')
            ->select('ledger_issuances.asset_id')
            ->selectRaw('SUM(CASE WHEN ledger_forms.status = ? AND ledger_returns.id IS NULL THEN 1 ELSE 0 END) as held', [AssetLiabilityForm::ACKNOWLEDGED])
            ->selectRaw('SUM(CASE WHEN ledger_returns.status = ? THEN 1 ELSE 0 END) as pending_inspection', [AssetReturn::PENDING_INSPECTION])
            ->selectRaw('SUM(CASE WHEN ledger_returns.status = ? THEN 1 ELSE 0 END) as pending_disposal', [AssetReturn::FOR_DISPOSAL]);
        $query = $assets->newQuery()->fromSub($assets, 'assets')
            ->leftJoinSub($ledger, 'ledger', 'ledger.asset_id', '=', 'assets.id');
        $held = 'COALESCE(ledger.held, 0)';
        $inspection = 'COALESCE(ledger.pending_inspection, 0)';
        $disposal = 'COALESCE(ledger.pending_disposal, 0)';

        if ($stock) {
            $owned = "(assets.quantity + $held + $inspection + $disposal)";
            $units = [
                'disposal' => $disposal,
                'inspection' => $inspection,
                'assigned' => $held,
                'attention' => 'CASE WHEN assets.needs_attention = 1 THEN assets.quantity ELSE 0 END',
                'available' => 'CASE WHEN assets.needs_attention = 1 THEN 0 ELSE assets.quantity END',
            ];
        } else {
            $owned = '1';
            $noOpenReturn = "$disposal = 0 AND $inspection = 0";
            $unassigned = "$noOpenReturn AND $held = 0 AND assets.assigned_marker = 0";
            $units = [
                'disposal' => "CASE WHEN $disposal > 0 THEN 1 ELSE 0 END",
                'inspection' => "CASE WHEN $disposal = 0 AND $inspection > 0 THEN 1 ELSE 0 END",
                'assigned' => "CASE WHEN $noOpenReturn AND ($held > 0 OR assets.assigned_marker = 1) THEN 1 ELSE 0 END",
                'attention' => "CASE WHEN $unassigned AND assets.needs_attention = 1 THEN 1 ELSE 0 END",
                'available' => "CASE WHEN $unassigned AND assets.needs_attention = 0 THEN 1 ELSE 0 END",
            ];
        }

        $query->selectRaw('COALESCE(SUM(assets.quantity), 0) as units')
            ->selectRaw("COALESCE(SUM($owned), 0) as owned")
            ->selectRaw("COALESCE(SUM(CASE WHEN assets.price IS NULL THEN $owned ELSE 0 END), 0) as missing_prices")
            ->selectRaw("COALESCE(SUM(CASE WHEN assets.price IS NULL THEN 0 ELSE $owned END), 0) as priced")
            ->selectRaw($key === 'system_units'
                ? "COALESCE(SUM(CASE WHEN assets.assigned_marker = 1 AND $held = 0 THEN 1 ELSE 0 END), 0) as legacy"
                : '0 as legacy');
        foreach ($units as $class => $expression) {
            $query->selectRaw("COALESCE(SUM($expression), 0) as {$class}_units, COALESCE(SUM(assets.price * ($expression)), 0) as {$class}_value");
        }

        return $query->first();
    }

    private function forLocation(Builder $query, ?string $location): Builder
    {
        if ($location === 'unassigned') {
            return $query->whereNull('location_id');
        }

        return $location === null ? $query : $query->where('location_id', $location);
    }
}
