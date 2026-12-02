<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const TABLE = 'asset_item_request_steps';

    private const RENAMED = [
        'asset_custodian' => ['label' => 'Site Director', 'description' => 'Reviews and endorses the request for the site'],
        'general_manager' => ['label' => 'Site IT Manager', 'description' => 'Final sign-off to release the item'],
    ];

    private const ORIGINAL = [
        'asset_custodian' => ['label' => 'Asset Custodian', 'description' => 'Checks stock availability and reserves the unit'],
        'general_manager' => ['label' => 'Admin / General Manager', 'description' => 'Final sign-off to release the item'],
    ];

    public function up(): void
    {
        $this->relabel(self::RENAMED);
    }

    public function down(): void
    {
        $this->relabel(self::ORIGINAL);
    }

    private function relabel(array $steps): void
    {
        if (! Schema::hasTable(self::TABLE)) {
            return;
        }
        foreach ($steps as $key => $values) {
            DB::table(self::TABLE)->where('key', $key)->update($values);
        }
    }
};
