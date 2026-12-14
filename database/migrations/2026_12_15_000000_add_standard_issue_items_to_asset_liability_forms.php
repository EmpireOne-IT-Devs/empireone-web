<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $leaders = DB::table('e_r_leaders')->whereNotNull('user_id')->pluck('user_id')->flip();

        $this->eachForm(function (array $items, object $form) use ($leaders) {
            $types = ['ID & Lanyard'];
            if ($leaders->has($form->assignee_id)) {
                $types[] = 'Access Badge/RFID';
            }

            foreach (array_diff($types, array_column($items, 'assetType')) as $type) {
                // Rows added here are marked so down() removes only these.
                $items[] = [
                    'assetTag' => null, 'assetType' => $type, 'brandModel' => null, 'serialNumber' => null,
                    'conditionAtIssuance' => null, 'purchaseValue' => null, 'remarks' => null,
                    'standardIssue' => true, 'backfilled' => true,
                ];
            }

            return $items;
        });
    }

    public function down(): void
    {
        $this->eachForm(fn (array $items) => array_values(array_filter(
            $items, fn ($item) => empty($item['backfilled']),
        )));
    }

    private function eachForm(callable $change): void
    {
        DB::table('asset_liability_forms')->select('id', 'assignee_id', 'document')->orderBy('id')
            ->chunkById(200, function ($forms) use ($change) {
                foreach ($forms as $form) {
                    $document = json_decode($form->document, true);
                    if (! is_array($document) || ! is_array($document['items'] ?? null)) {
                        continue;
                    }

                    $items = $change($document['items'], $form);
                    if ($items === $document['items']) {
                        continue;
                    }

                    $document['items'] = $items;
                    DB::table('asset_liability_forms')->where('id', $form->id)
                        ->update(['document' => json_encode($document)]);
                }
            });
    }
};
