<?php

namespace App\Http\Requests\AssetInventory;

use App\Models\AssetInventory\AssetReturn;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class InspectAssetReturnRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('inspect', $this->route('assetReturn'));
    }

    public function rules(): array
    {
        return [
            'disposition' => ['required', Rule::in(AssetReturn::DISPOSITIONS)],
            'inspectionNotes' => ['nullable', 'string', 'max:4000'],
        ];
    }
}
