<?php

namespace App\Http\Requests\AssetInventory;

use App\Models\AssetInventory\AssetSavedReport;
use App\Services\AssetReportService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GenerateAssetReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', AssetSavedReport::class) ?? false;
    }

    public function rules(AssetReportService $reports): array
    {
        $type = $this->input('type');
        $definition = is_string($type) ? (AssetReportService::TYPES[$type] ?? null) : null;

        if (! ($definition['location'] ?? false)) {
            $locationRules = ['prohibited'];
        } elseif ($this->input('filters.location') === 'unassigned') {
            $locationRules = ['nullable', Rule::in(['unassigned'])];
        } else {
            $locationRules = ['nullable', 'integer', Rule::exists('locations', 'id')];
        }

        $statuses = $definition && $this->filled('filters.status') ? $reports->statuses($type) : [];

        return [
            'type' => ['required', 'string', Rule::in(array_keys(AssetReportService::TYPES))],
            'format' => ['required', 'string', Rule::in(AssetSavedReport::FORMATS)],
            'name' => ['nullable', 'string', 'max:150'],
            'filters' => ['nullable', 'array:status,location,date_from,date_to'],
            'filters.status' => ['nullable', 'string', Rule::in($statuses)],
            'filters.location' => $locationRules,
            'filters.date_from' => ['nullable', 'date_format:Y-m-d'],
            'filters.date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:filters.date_from'],
        ];
    }

    public function attributes(): array
    {
        return [
            'type' => 'report type',
            'name' => 'report name',
            'filters.status' => 'status',
            'filters.location' => 'location',
            'filters.date_from' => 'start date',
            'filters.date_to' => 'end date',
        ];
    }

    public function messages(): array
    {
        return ['filters.location.prohibited' => 'This report type cannot be filtered by location.'];
    }

    /** Validated filters with empty values removed. */
    public function filters(): array
    {
        return array_filter(
            $this->validated('filters') ?? [],
            fn ($value) => $value !== null && $value !== '',
        );
    }
}
