<?php

namespace App\Http\Requests\AssetInventory;

use App\Models\AssetInventory\AssetReturn;
use App\Services\AssetInventorySearch;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAssetReturnRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', AssetReturn::class);
    }

    public function rules(): array
    {
        return [
            'assetCategory' => ['required', Rule::in(array_column(AssetInventorySearch::SOURCES, 0))],
            'assetUuid' => ['required', 'uuid'],
            'liabilityFormUuid' => ['required', 'uuid'],
            'reason' => ['required', Rule::in(AssetReturn::REASONS)],
            'condition' => ['required', Rule::in(AssetReturn::CONDITIONS)],
            'notes' => ['nullable', 'string', 'max:4000'],
        ];
    }
}
