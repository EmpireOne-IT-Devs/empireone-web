<?php

namespace App\Http\Requests\AssetInventory;

use App\Models\AssetInventory\AssetLiabilityForm;
use App\Services\AssetInventorySearch;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;
use Illuminate\Validation\Validator;

class StorePaperLiabilityForm extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('recordPaper', AssetLiabilityForm::class);
    }

    public function rules(): array
    {
        return [
            'employeeProfileId' => ['required', 'integer', 'min:1'],
            'signedDate' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'issueDate' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:signedDate'],
            'accountProgram' => ['nullable', 'string', 'max:150'],
            'location' => ['nullable', 'string', 'max:150', Rule::exists('locations', 'name')],
            'items' => ['required', 'array', 'list', 'min:1', 'max:20'],
            'items.*' => ['required', 'array:assetCategory,assetUuid'],
            'items.*.assetCategory' => ['required', Rule::in(array_column(AssetInventorySearch::SOURCES, 0))],
            'items.*.assetUuid' => ['required', 'uuid'],
            'scan' => ['nullable', 'file', File::types(['pdf', 'jpg', 'jpeg', 'png'])->max('10mb')],
        ];
    }

    public function messages(): array
    {
        return ['location.exists' => 'Select a location from the list.'];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $seen = [];
            $items = $this->input('items', []);
            if (! is_array($items)) {
                return;
            }

            foreach ($items as $index => $item) {
                if (! is_array($item) || ! is_string($item['assetCategory'] ?? null)
                    || ! is_string($item['assetUuid'] ?? null)) {
                    continue;
                }

                $key = $item['assetCategory'].':'.strtolower($item['assetUuid']);
                if (isset($seen[$key])) {
                    $validator->errors()->add("items.{$index}.assetUuid", 'Select each inventory asset only once.');
                    continue;
                }
                $seen[$key] = true;
            }
        });
    }
}
