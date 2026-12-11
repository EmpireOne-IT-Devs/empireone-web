<?php

namespace App\Http\Resources\AssetInventory;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssetReturnResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $issuance = $this->issuance;
        $form = $issuance?->form;

        return [
            'uuid' => $this->uuid,
            'assetCategory' => $issuance?->asset_category,
            'assetTag' => $issuance?->asset_tag,
            'employeeName' => $form?->employee_name,
            'employeeNumber' => $form?->employee_number,
            'liabilityFormUuid' => $form?->uuid,
            'reason' => $this->reason,
            'condition' => $this->condition,
            'notes' => $this->notes,
            'status' => $this->status,
            'recordedBy' => $this->recordedBy?->name,
            'createdAt' => $this->created_at,
            'inspectedBy' => $this->inspectedBy?->name,
            'inspectionNotes' => $this->inspection_notes,
            'inspectedAt' => $this->inspected_at,
        ];
    }
}
