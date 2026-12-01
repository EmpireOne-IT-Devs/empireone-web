<?php

namespace App\Http\Requests\AssetInventory;

use Illuminate\Foundation\Http\FormRequest;

class AcknowledgeAssetLiabilityFormOnBehalf extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('acknowledgeOnBehalf', $this->route('liabilityForm'));
    }

    public function rules(): array
    {
        return [
            'accepted' => ['required', 'accepted'],
            'templateVersion' => ['required', 'string', 'max:40'],
            'note' => ['required', 'string', 'min:5', 'max:500'],
        ];
    }
}
