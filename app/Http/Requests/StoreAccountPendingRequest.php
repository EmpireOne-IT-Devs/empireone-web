<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreAccountPendingRequest extends FormRequest
{
    private const DUPLICATE_DETAILS_MESSAGE = 'Your details already exist in the system. Please verify your information.';

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'location_id' => ['required', 'integer', 'exists:locations,id'],
            'full_name' => ['required', 'string', 'max:255'],
            'eid' => ['required', 'string', 'max:100'],
            'employee_email' => ['required', 'email', 'max:255'],
            'position' => ['required', 'string', 'max:255'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            if (app(\App\Services\Account\FindDuplicateEmployeeService::class)->hasDuplicate($this->validated())) {
                $validator->errors()->add('duplicate_details', self::DUPLICATE_DETAILS_MESSAGE);
            }
        });
    }
}
