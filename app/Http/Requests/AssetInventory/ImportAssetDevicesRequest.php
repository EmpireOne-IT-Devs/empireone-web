<?php

namespace App\Http\Requests\AssetInventory;

use Illuminate\Foundation\Http\FormRequest;

class ImportAssetDevicesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'siteId' => ['required', 'integer', 'exists:sites,id'],
            'rows' => ['required', 'array', 'min:1', 'max:500'],
        ];
    }
}
