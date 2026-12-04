<?php

namespace App\Http\Requests\AssetInventory;

use App\Models\AssetInventory\AssetSystemUnit;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAssetSystemUnitRequest extends FormRequest
{
    public function authorize(): bool
    {
        $unit = $this->route('asset_system_unit');

        return $unit
            ? $this->user()->can('update', $unit)
            : $this->user()->can('create', AssetSystemUnit::class);
    }

    public function rules(): array
    {
        // Imported units have no hardware specs or location, so an edit must not force them to be filled in.
        $spec = $this->route('asset_system_unit') ? 'nullable' : 'required';

        return [
            'siteId' => [$this->route('asset_system_unit') ? 'nullable' : 'required', 'integer', 'exists:sites,id'],
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'type' => ['required', Rule::in(AssetSystemUnit::TYPES)],
            'cpu' => [$spec, 'string', 'max:150'],
            'ram' => [$spec, 'string', 'max:150'],
            'storage' => [$spec, 'string', 'max:150'],
            'os' => [$spec, 'string', 'max:150'],
            'status' => ['required', Rule::in(AssetSystemUnit::STATUSES)],
            'location' => [$this->filled('siteId') ? 'nullable' : $spec, 'string', 'max:150'],
            'station' => ['nullable', 'string', 'max:100'],
        ];
    }
}
