<?php

namespace App\Http\Resources\AssetInventory;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssetReturnIssuedResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $issuance = $this->resource;
        $form = $issuance->form;
        $asset = $issuance->getAttribute('inventoryAsset');

        return [
            'assetCategory' => $issuance->asset_category,
            'assetUuid' => $asset?->uuid,
            'assetTag' => $issuance->asset_tag,
            'assetName' => $asset?->name ?? $asset?->device_type ?? $asset?->monitor_type
                ?? $asset?->peripheral_type ?? $asset?->part_type ?? $asset?->system_type ?? $asset?->category,
            'serialNumber' => $asset?->serial_number,
            'employeeName' => $form?->employee_name,
            'employeeNumber' => $form?->employee_number,
            'liabilityFormUuid' => $form?->uuid,
            'issuedAt' => $form?->issue_date ?? $form?->acknowledged_at ?? $form?->created_at,
        ];
    }
}
