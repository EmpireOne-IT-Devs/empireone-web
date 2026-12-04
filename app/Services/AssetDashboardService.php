<?php

namespace App\Services;

use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetPurchaseRequest;
use App\Models\AssetInventory\AssetSystemUnit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AssetDashboardService
{
    private const BASE = '/accounts/administrator/asset_inventory/';

    public function summary(?string $location = null): array
    {
        $categories = [
            'monitors' => ['Monitors', AssetMonitor::class, 'monitors', 'availability = ?', ['Assigned'], false, ['For Repair', 'Out of Service']],
            'system_units' => ['System Units', AssetSystemUnit::class, 'system_unit', 'status = ?', ['Assigned'], false, ['Maintenance']],
            'peripherals' => ['Peripherals', AssetPeripheral::class, 'peripherals', null, [], true, []],
            'devices' => ['Devices', AssetDevice::class, 'devices', 'availability = ?', ['Assigned'], false, ['For Repair', 'Defective']],
            'parts' => ['Parts & Accessories', AssetPart::class, 'parts_and_accessories', null, [], true, ['For Repair', 'Defective']],
            'other_assets' => ['Other Assets', AssetOtherAsset::class, 'other_assets', "assigned_to IS NOT NULL AND TRIM(assigned_to) <> '' AND LOWER(TRIM(assigned_to)) <> 'available'", [], false, ['In Maintenance']],
        ];
        $distribution = [];
        $alerts = [];
        $activity = collect();
        $value = 0;
        $stockValue = 0;
        $assignedValue = 0;
        $attentionValue = 0;
        $missingPrices = 0;

        foreach ($categories as $key => [$label, $model, $path, $assignedCondition, $bindings, $stock, $repairStatuses]) {
            $query = $this->forLocation($model::query(), $location);
            $quantity = $stock ? 'quantity' : '1';
            $query->selectRaw("COALESCE(SUM($quantity), 0) as units");
            if ($assignedCondition) {
                $query->selectRaw("COALESCE(SUM(CASE WHEN $assignedCondition THEN 1 ELSE 0 END), 0) as assigned", $bindings);
            }
            if ($key !== 'system_units') {
                $query->selectRaw("COALESCE(SUM(price * $quantity), 0) as value, COALESCE(SUM(CASE WHEN price IS NULL THEN $quantity ELSE 0 END), 0) as missing_prices");
                if ($assignedCondition) {
                    $query->selectRaw("COALESCE(SUM(CASE WHEN $assignedCondition THEN price ELSE 0 END), 0) as assigned_value", $bindings);
                }
                if ($repairStatuses) {
                    $placeholders = implode(', ', array_fill(0, count($repairStatuses), '?'));
                    $query->selectRaw("COALESCE(SUM(CASE WHEN status IN ($placeholders) THEN price * $quantity ELSE 0 END), 0) as attention_value", $repairStatuses);
                }
            }
            $aggregate = $query->first();
            $categoryValue = $key === 'system_units' ? null : (float) $aggregate->value;
            $value += $categoryValue ?? 0;
            $stockValue += $stock ? $categoryValue : 0;
            $assignedValue += $key !== 'system_units' && $assignedCondition ? (float) $aggregate->assigned_value : 0;
            $attentionValue += $key !== 'system_units' && $repairStatuses ? (float) $aggregate->attention_value : 0;
            $missingPrices += $key === 'system_units' ? (int) $aggregate->units : (int) $aggregate->missing_prices;
            $distribution[] = [
                'key' => $key, 'label' => $label, 'count' => (int) $aggregate->units,
                'assigned' => $assignedCondition ? (int) $aggregate->assigned : null,
                'value' => $categoryValue, 'href' => self::BASE.$path,
            ];

            if ($stock) {
                $low = $this->forLocation(
                    $model::query()->whereColumn('quantity', '<=', 'low_stock_threshold'),
                    $location,
                )->count();
                if ($low) {
                    $alerts[] = ['label' => "$label: low or zero stock", 'count' => $low, 'href' => self::BASE.$path];
                }
            }
            if ($repairStatuses) {
                $repair = $this->forLocation($model::query()->whereIn('status', $repairStatuses), $location)->count();
                if ($repair) {
                    $alerts[] = ['label' => "$label: needs attention", 'count' => $repair, 'href' => self::BASE.$path];
                }
            }
            foreach ($this->forLocation(
                $model::query()->whereNotNull('created_at')->latest('created_at')->latest('id')->limit(10),
                $location,
            )->get(['uuid', 'asset_tag', 'created_at']) as $asset) {
                $activity->push([
                    'id' => $key.'-'.$asset->uuid, 'date' => $asset->created_at->toISOString(),
                    'asset' => $asset->asset_tag, 'category' => $label, 'event' => 'Added',
                    'actor' => null, 'href' => self::BASE.$path,
                ]);
            }
        }

        $pendingItems = AssetItemRequest::whereIn('status', [AssetItemRequest::PENDING, AssetItemRequest::IN_PROGRESS])->count();
        $pendingPurchases = AssetPurchaseRequest::whereIn('status', [AssetPurchaseRequest::PENDING, AssetPurchaseRequest::IN_PROGRESS])->count();
        $pendingForms = AssetLiabilityForm::where('status', AssetLiabilityForm::PENDING)->count();
        foreach ([
            ['Item requests awaiting approval', $pendingItems, 'item_request'],
            ['Purchase requests awaiting approval', $pendingPurchases, 'purchase_request'],
            ['Forms awaiting acknowledgment', $pendingForms, 'liability_form'],
        ] as [$label, $count, $path]) {
            if ($count) {
                $alerts[] = ['label' => $label, 'count' => $count, 'href' => self::BASE.$path];
            }
        }

        foreach (AssetItemRequest::whereNotNull('created_at')->latest('created_at')->latest('id')->limit(10)->get(['uuid', 'asset_name', 'requester_name', 'created_at']) as $item) {
            $activity->push([
                'id' => 'request-'.$item->uuid, 'date' => $item->created_at->toISOString(),
                'asset' => $item->asset_name, 'category' => 'Item request', 'event' => 'Submitted',
                'actor' => $item->requester_name, 'href' => self::BASE.'item_request/'.$item->uuid,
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
                'actor' => $step->approver_name, 'href' => self::BASE.'item_request/'.$step->uuid,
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
                    'actor' => $form->printed_name, 'href' => self::BASE.'item_request/'.$form->itemRequest->uuid,
                ]);
            }
        }

        return [
            'categories' => $distribution,
            'stations' => (int) $this->forLocation(
                AssetSystemUnit::query()->selectRaw("COUNT(DISTINCT NULLIF(LOWER(TRIM(station)), '')) as aggregate"),
                $location,
            )->value('aggregate'),
            'value' => $value,
            'stockValue' => $stockValue,
            'assignedValue' => $assignedValue,
            'attentionValue' => $attentionValue,
            'missingPrices' => $missingPrices,
            'alerts' => $alerts,
            'activity' => $activity->sortByDesc('date')->take(10)->values()->all(),
            'updatedAt' => now()->toISOString(),
        ];
    }

    private function forLocation(Builder $query, ?string $location): Builder
    {
        if ($location === 'unassigned') {
            return $query->whereNull('location_id');
        }

        return $location === null ? $query : $query->where('location_id', $location);
    }
}
