<?php

namespace App\Http\Resources\AssetInventory;

use App\Services\AssetLiabilityFormService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaperLiabilityEmployeeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->getKey(),
            'name' => $this->user?->name ?? '',
            'employeeNumber' => $this->employee_id,
            'hasAccount' => filled($this->user?->name),
            // Only the check result is sent. The signature image stays out of search results.
            'hasSignature' => app(AssetLiabilityFormService::class)->isPngSignature($this->signature),
            'accountProgram' => $this->account_program,
            'hireDate' => $this->started_at,
            'location' => $this->location_name,
        ];
    }
}
