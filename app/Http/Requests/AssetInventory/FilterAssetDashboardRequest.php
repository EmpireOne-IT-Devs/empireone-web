<?php

namespace App\Http\Requests\AssetInventory;

use App\Models\AssetInventory\AssetDevice;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FilterAssetDashboardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('viewAny', AssetDevice::class) ?? false;
    }

    public function rules(): array
    {
        $locationRules = ['nullable'];
        if ($this->input('location') === 'unassigned') {
            $locationRules[] = Rule::in(['unassigned']);
        } else {
            $locationRules[] = 'integer';
            $locationRules[] = Rule::exists('locations', 'id');
        }

        return ['location' => $locationRules];
    }
}
