<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Models\AssetInventory\AssetDevice;
use App\Models\AssetInventory\AssetMonitor;
use App\Models\AssetInventory\AssetOtherAsset;
use App\Models\AssetInventory\AssetPart;
use App\Models\AssetInventory\AssetPeripheral;
use App\Models\AssetInventory\AssetSystemUnit;
use App\Services\AssetImportAiAdvisor;
use App\Services\AssetImportClassifier;
use App\Services\AssetImportService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class AssetImportController extends Controller
{
    const MODULE_MODELS = [
        'devices' => AssetDevice::class,
        'monitors' => AssetMonitor::class,
        'parts' => AssetPart::class,
        'other_assets' => AssetOtherAsset::class,
        'peripherals' => AssetPeripheral::class,
        'system_units' => AssetSystemUnit::class,
    ];

    /**
     * Route + validate + warn. No DB write.
     */
    public function analyze(Request $request, AssetImportClassifier $classifier, AssetImportAiAdvisor $ai)
    {
        $this->extendExecutionTime();
        Gate::authorize('import', AssetDevice::class);

        $request->validate([
            'rows' => ['required', 'array', 'min:1', 'max:500'],
        ]);

        $rows = $request->input('rows');
        $results = [];
        $advisoryCandidates = [];
        $aiUsed = false;

        foreach ($rows as $index => $row) {
            $module = $classifier->route($row);

            if ($module === null) {
                $advisoryCandidates[$index] = $row;
                $results[$index] = [
                    'module' => null,
                    'status' => 'unknown',
                    'warnings' => ['Unrecognized unit — needs review'],
                    'payload' => null,
                ];
                continue;
            }

            [$payload, $errors] = $classifier->normalize($module, $row);

            $results[$index] = [
                'module' => $module,
                'status' => empty($errors) ? 'ready' : 'invalid',
                'warnings' => $errors,
                'payload' => $payload,
            ];

            if ($classifier->needsAiAdvisory($row, $module, $errors)) {
                $advisoryCandidates[$index] = $row;
            }
        }

        // AI advisory for unresolved or ambiguous rows.
        if (!empty($advisoryCandidates)) {
            $advice = $ai->advise($advisoryCandidates);
            $aiUsed = !empty($advice);
            foreach ($advisoryCandidates as $index => $row) {
                $suggestion = $advice[$index] ?? null;
                $module = $suggestion['module'] ?? null;
                $warning = $suggestion['warning'] ?? null;
                $currentModule = $results[$index]['module'] ?? null;

                if ($currentModule === null && $module && isset(self::MODULE_MODELS[$module])) {
                    [$payload, $errors] = $classifier->normalize($module, $row);
                    $warnings = array_merge($errors, $warning ? [$warning] : []);
                    $results[$index] = [
                        'module' => $module,
                        'status' => empty($errors) ? 'ready' : 'invalid',
                        'warnings' => $warnings,
                        'payload' => $payload,
                        'ai' => true,
                    ];
                    continue;
                }

                if (!$suggestion) {
                    if ($currentModule === null) {
                        $results[$index]['warnings'][] = 'AI could not classify this row';
                    }
                    continue;
                }

                if ($warning) {
                    $results[$index]['warnings'][] = $warning;
                }

                if ($currentModule !== null && $module && $module !== $currentModule && isset(self::MODULE_MODELS[$module])) {
                    $results[$index]['warnings'][] = 'AI suggested '.$module.', keeping deterministic '.$currentModule.'.';
                }

                $results[$index]['warnings'] = array_values(array_unique(array_filter($results[$index]['warnings'])));
                $results[$index]['ai'] = true;
            }
        }

        // Group counts per module.
        $grouped = [];
        foreach ($results as $r) {
            $key = $r['module'] ?? 'unknown';
            $grouped[$key] = ($grouped[$key] ?? 0) + 1;
        }

        return response()->json([
            'rows' => array_values($results),
            'grouped' => $grouped,
            'ai_used' => $aiUsed,
        ]);
    }

    /**
     * Write routed rows to all module tables.
     */
    public function commit(Request $request, AssetImportService $service)
    {
        $this->extendExecutionTime();
        Gate::authorize('import', AssetDevice::class);

        $request->validate([
            'siteId' => ['required', 'integer', 'exists:sites,id'],
            'modules' => ['required', 'array'],
            'modules.*.rows' => ['required', 'array', 'min:1', 'max:500'],
        ]);

        $summary = [];

        foreach ($request->input('modules') as $module => $payload) {
            if (!isset(self::MODULE_MODELS[$module])) {
                continue;
            }
            $modelClass = self::MODULE_MODELS[$module];
            $result = $service->import($modelClass, $payload['rows'], $request->input('siteId'));
            $summary[$module] = $result;
        }

        return response()->json(['modules' => $summary]);
    }

    private function extendExecutionTime(): void
    {
        if (function_exists('set_time_limit')) {
            set_time_limit(120);
        }
    }
}
