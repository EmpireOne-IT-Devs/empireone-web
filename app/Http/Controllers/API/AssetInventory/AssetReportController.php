<?php

namespace App\Http\Controllers\API\AssetInventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssetInventory\GenerateAssetReportRequest;
use App\Http\Resources\AssetInventory\AssetReportRowResource;
use App\Http\Resources\AssetInventory\AssetReportSummaryResource;
use App\Http\Resources\AssetInventory\AssetSavedReportResource;
use App\Models\AssetInventory\AssetSavedReport;
use App\Services\AssetReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AssetReportController extends Controller
{
    private const NO_STORE = ['Cache-Control' => 'private, no-store'];

    public function __construct(private AssetReportService $service) {}

    public function summary(): JsonResponse
    {
        Gate::authorize('viewAny', AssetSavedReport::class);

        return AssetReportSummaryResource::collection($this->service->summary())
            ->response()->withHeaders(self::NO_STORE);
    }

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', AssetSavedReport::class);
        $validated = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ]);

        return AssetSavedReportResource::collection($this->service->saved((int) ($validated['per_page'] ?? 10)))
            ->response()->withHeaders(self::NO_STORE);
    }

    public function rows(Request $request, AssetSavedReport $report): JsonResponse
    {
        Gate::authorize('view', $report);
        $this->assertKnownType($report);
        $validated = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $preview = $this->service->preview($report, (int) ($validated['per_page'] ?? 25));

        return AssetReportRowResource::collection($preview['rows'])
            ->additional(['columns' => $preview['columns'], 'report' => new AssetSavedReportResource($report->load('user:id,name'))])
            ->response()->withHeaders(self::NO_STORE);
    }

    public function store(GenerateAssetReportRequest $request): StreamedResponse
    {
        Gate::authorize('create', AssetSavedReport::class);

        $type = $request->validated('type');
        $filters = $request->filters();

        // Recorded after writing, so the "last generated" date only reflects reports that were fully written.
        $format = $request->validated('format');

        return $this->stream(
            $type,
            $filters,
            $format,
            fn () => $this->service->record(
                $request->user(), $type, $filters, $format, $request->validated('name'),
            ),
        );
    }

    public function download(Request $request, AssetSavedReport $report): StreamedResponse
    {
        Gate::authorize('view', $report);
        $this->assertKnownType($report);
        $validated = $request->validate([
            'format' => ['sometimes', 'string', Rule::in(AssetSavedReport::FORMATS)],
        ]);
        $format = $validated['format'] ?? $report->format;

        return $this->stream($report->report_type, $report->filters ?? [], $format, report: $report);
    }

    public function regenerate(AssetSavedReport $report): StreamedResponse
    {
        Gate::authorize('update', $report);
        $this->assertKnownType($report);

        return $this->stream(
            $report->report_type,
            $report->filters ?? [],
            $report->format,
            function () use ($report) {
                $this->service->regenerated($report);

                return $report;
            },
        );
    }

    public function destroy(AssetSavedReport $report): Response
    {
        Gate::authorize('delete', $report);
        $report->delete();

        return response()->noContent();
    }

    private function stream(
        string $type,
        array $filters,
        string $format,
        ?callable $after = null,
        ?AssetSavedReport $report = null,
    ): StreamedResponse
    {
        $count = $this->service->assertExportable($type, $filters, $format !== 'csv');
        if ($count !== null) {
            $this->service->assertWithinFormatLimit($format, $count);
        }
        $extension = $format === 'csv' ? 'csv' : 'json';
        $filename = sprintf('%s-report-%s.%s', str_replace('_', '-', $type), now()->format('Y-m-d'), $extension);

        if ($format !== 'csv') {
            return response()->streamDownload(function () use ($type, $filters, $after, $report) {
                $columns = $this->service->columnHeadings($type);
                echo '{"columns":'.json_encode($columns, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE).',"data":[';

                $separator = '';
                foreach ($this->service->exportRows($type, $filters) as $row) {
                    $resource = (new AssetReportRowResource($row))->resolve(request());
                    echo $separator.json_encode($resource, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
                    $separator = ',';
                }

                $savedReport = $after ? $after() : $report;
                if ($savedReport) {
                    $savedReport->loadMissing('user:id,name');
                    echo '],"report":'.json_encode(
                        (new AssetSavedReportResource($savedReport))->resolve(request()),
                        JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE,
                    ).'}';
                    return;
                }

                echo ']}';
            }, $filename, ['Content-Type' => 'application/json; charset=UTF-8', ...self::NO_STORE]);
        }

        return response()->streamDownload(function () use ($type, $filters, $after) {
            $output = fopen('php://output', 'w');
            foreach ($this->service->export($type, $filters) as $row) {
                fputcsv($output, $row);
            }
            fclose($output);

            if ($after) {
                $after();
            }
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8', ...self::NO_STORE]);
    }

    private function assertKnownType(AssetSavedReport $report): void
    {
        abort_unless(isset(AssetReportService::TYPES[$report->report_type]), 404, 'This report type is no longer available.');
    }
}
