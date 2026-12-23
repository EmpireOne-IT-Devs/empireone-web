<?php

namespace App\Services;

use App\Models\Account;
use App\Models\Account\AccountEmployee;
use App\Models\AssetInventory\AssetItemRequest;
use App\Models\AssetInventory\AssetLiabilityForm;
use App\Models\AssetInventory\AssetLiabilityFormAsset;
use App\Models\Location;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use League\Flysystem\FilesystemException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class PaperLiabilityFormService
{
    private const DISK = 'liability_paper_scans';

    private const STOCK = ['parts', 'peripherals'];

    public function __construct(private AssetLiabilityFormService $liabilityForms) {}

    public function employees(string $term): Collection
    {
        return $this->profiles()
            ->where(fn (Builder $query) => $query->whereLike('employee_id', "%{$term}%")
                ->orWhereHas('user', fn (Builder $user) => $user->whereLike('name', "%{$term}%")))
            ->orderBy('employee_id')->orderByDesc('id')->limit(20)->get();
    }

    public function create(User $recorder, array $values, ?UploadedFile $scan): AssetLiabilityForm
    {
        abort_unless(AssetLiabilityFormAsset::returnLedgerReady(), 409,
            'Paper records are unavailable until the liability and return database updates are applied. Ask your administrator to run the pending migrations, then try again.');

        $profile = $this->profiles()->find($values['employeeProfileId']);
        $employeeError = match (true) {
            ! $profile => 'Employee does not exist in the system.',
            blank($profile->user?->name) => 'Employee account not found. Please verify the employee\'s account before proceeding.',
            ! $this->liabilityForms->isPngSignature($profile->signature) => 'Employee signature not found. Please ensure that the employee has an existing signature on their profile.',
            default => null,
        };
        if ($employeeError !== null) {
            throw ValidationException::withMessages(['employeeProfileId' => $employeeError]);
        }

        $uuid = (string) Str::uuid();
        $path = null;

        try {
            return DB::transaction(function () use ($recorder, $profile, $values, $scan, $uuid, &$path) {
                $employee = $profile->user;
                $items = [];
                $issued = [];
                foreach ($values['items'] as $index => $item) {
                    $field = "items.{$index}.assetUuid";
                    $category = $item['assetCategory'];
                    $asset = $this->findAsset($category, $item['assetUuid']);
                    if (! $asset) {
                        throw ValidationException::withMessages([
                            $field => 'The selected inventory asset no longer exists. Search again and select a current asset.',
                        ]);
                    }

                    $items[] = [
                        ...$this->liabilityForms->assetSnapshot($asset),
                        'assetCategory' => $category,
                        'assetUuid' => $item['assetUuid'],
                    ];
                    $this->issue($asset, $category, $employee, $field);
                    $issued[] = [
                        'asset_category' => $category,
                        'asset_id' => $asset->getKey(),
                        'asset_tag' => $asset->asset_tag,
                        'issued_to_user_id' => $employee->getKey(),
                        'issued_by' => $recorder->getKey(),
                    ];
                }

                $path = $scan ? $this->storeScan($uuid, $scan) : null;
                $form = AssetLiabilityForm::create([
                    'uuid' => $uuid,
                    'assignee_id' => $employee->getKey(),
                    'employee_name' => $employee->name,
                    'employee_number' => $profile->employee_id,
                    'asset_tag' => collect($items)->pluck('assetTag')->filter()->first() ?? '',
                    'source' => AssetLiabilityForm::SOURCE_PAPER,
                    'status' => AssetLiabilityForm::ACKNOWLEDGED,
                    'template_version' => AssetLiabilityForm::TEMPLATE_VERSION,
                    'issue_date' => $values['issueDate'] ?? null,
                    'paper_signed_date' => $values['signedDate'],
                    'recorded_by' => $recorder->getKey(),
                    'paper_scan_path' => $path,
                    // The employee signed the paper original, so their saved signature is copied, never generated.
                    'printed_name' => $employee->name,
                    'signature' => $profile->signature,
                    'document' => [
                        'accountProgram' => $values['accountProgram'] ?? null,
                        // Taken from the profile as stored, like digital forms, so the browser cannot alter it.
                        'hireDate' => $profile->started_at,
                        'location' => $values['location'] ?? null,
                        'items' => $this->liabilityForms->withStandardItems($employee->getKey(), $items),
                    ],
                ]);
                $form->assets()->createMany($issued);

                return $form;
            }, 3);
        } catch (Throwable $exception) {
            if ($path !== null) {
                try {
                    Storage::disk(self::DISK)->delete($path);
                } catch (FilesystemException $cleanupError) {
                    report($cleanupError);
                }
            }
            throw $exception;
        }
    }

    private function issue(Model $asset, string $category, User $employee, string $field): void
    {
        $label = $asset->asset_tag ?: ($asset->serial_number ?: 'This asset');
        if (AssetUsageGuard::hasNonIssuableStatus($asset)) {
            $account = strtolower(trim((string) $asset->account));
            $reason = match (true) {
                in_array($asset->status, AssetUsageGuard::NON_ISSUABLE_STATUSES, true) => "its status is {$asset->status}",
                ! in_array($account, ['', 'stock', 'available'], true) => "the current inventory account is {$asset->account}. Verify the account return before issuing",
                in_array($category, self::STOCK, true) && $asset->quantity < 1 => 'there is no stock available',
                in_array($asset->status, ['Assigned', 'Deployed'], true) || $asset->availability === 'Assigned' => 'it is currently assigned',
                $asset->availability === 'Unavailable' => 'its current availability is Unavailable',
                default => 'the import hold has not cleared. Check the assignment, return status and historical notes',
            };
            throw ValidationException::withMessages([$field => "{$label} cannot be issued: {$reason}."]);
        }
        $reservation = isset(AssetItemRequest::ASSETS[$category])
            ? AssetItemRequest::where('asset_type', $category)->where('asset_id', $asset->getKey())
                ->where('reservation_active', true)->first(['item_request_id'])
            : null;

        if (in_array($category, self::STOCK, true)) {
            // A pending item request holds one unit of this stock.
            if ($asset->quantity - ($reservation ? 1 : 0) < 1) {
                throw ValidationException::withMessages([$field => "{$label} has no stock available to issue."]);
            }
            $asset->decrement('quantity');

            return;
        }

        if ($reservation) {
            throw ValidationException::withMessages([
                $field => "{$label} is reserved for item request {$reservation->item_request_id}. Complete or cancel that request first.",
            ]);
        }

        [$held, $holder] = match ($category) {
            'devices', 'monitors' => [$asset->availability !== 'Available', trim((string) $asset->issued_to)],
            'other_assets' => [$asset->status !== 'Available' || trim((string) $asset->assigned_to) !== '', trim((string) $asset->assigned_to)],
            'system_units' => [$asset->status !== 'Available', ''],
        };
        if ($held) {
            $previous = AssetLiabilityFormAsset::query()
                ->where('asset_category', $category)->where('asset_id', $asset->getKey())
                ->whereHas('form', fn (Builder $form) => $form->where('source', AssetLiabilityForm::SOURCE_PAPER)
                    ->where('status', AssetLiabilityForm::ACKNOWLEDGED))
                ->with('form:id,employee_name,created_at')->latest('id')->first();
            $recordedForEmployee = $previous && (int) $previous->issued_to_user_id === (int) $employee->getKey();
            $sameHolder = $holder !== ''
                ? strcasecmp($holder, trim($employee->name)) === 0
                : (! $previous || $recordedForEmployee);
            if (! $sameHolder) {
                $name = $holder !== '' ? $holder : $previous->form->employee_name;
                throw ValidationException::withMessages([
                    $field => "{$label} is already issued to {$name}. Return or reassign it in inventory before recording this form.",
                ]);
            }
            if ($recordedForEmployee) {
                throw ValidationException::withMessages([
                    $field => "{$label} is already recorded for this employee on {$previous->form->reference()}.",
                ]);
            }
        }

        $asset->update(match ($category) {
            'devices', 'monitors' => [
                'availability' => 'Assigned', 'issued_to' => $employee->name, 'received_by' => $employee->name,
            ],
            'other_assets' => ['assigned_to' => $employee->name],
            'system_units' => ['status' => 'Assigned'],
        });
    }

    public function download(AssetLiabilityForm $form): StreamedResponse
    {
        $path = $form->paper_scan_path;
        $disk = Storage::disk(self::DISK);
        abort_unless($path && $disk->exists($path), 404, 'No paper scan is available.');

        return $disk->download($path, sprintf('%s-paper-scan.%s', $form->reference(), pathinfo($path, PATHINFO_EXTENSION)), [
            'Cache-Control' => 'private, no-store',
            'Content-Type' => 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function profiles(): Builder
    {
        // Profiles without a linked account stay searchable so the recorder is told why they cannot be used.
        return AccountEmployee::query()->whereNotNull('employee_id')->where('employee_id', '<>', '')
            ->addSelect([
                'account_program' => Account::query()->select('name')
                    ->whereColumn('accounts.id', 'account_employees.account_id'),
                'location_name' => Location::query()->select('name')
                    ->whereColumn('locations.id', 'account_employees.location_id'),
            ])
            ->with('user:id,name');
    }

    private function findAsset(string $category, string $uuid): ?Model
    {
        $model = AssetInventorySearch::modelForCategory($category);

        return $model ? $model::query()->where('uuid', $uuid)->lockForUpdate()->first() : null;
    }

    private function storeScan(string $uuid, UploadedFile $scan): string
    {
        try {
            $path = Storage::disk(self::DISK)->putFileAs($uuid, $scan, 'scan.'.$scan->extension());
        } catch (FilesystemException $exception) {
            report($exception);
            abort(503, 'Unable to store the paper scan. Please try again.');
        }

        abort_if($path === false, 503, 'Unable to store the paper scan. Please try again.');

        return $path;
    }
}
