<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const UNIQUE_TAG_TABLES = [
        'asset_devices',
        'asset_monitors',
        'asset_parts',
        'asset_peripherals',
        'asset_other_assets',
        'asset_system_units',
    ];

    private const INDEXED_TAG_TABLES = [
        'asset_liability_forms',
    ];

    private const PLAIN_TAG_TABLES = [
        'asset_item_requests',
    ];

    public function up(): void
    {
        foreach (self::UNIQUE_TAG_TABLES as $table) {
            $this->changeAssetTagNullability($table, true, 'unique');
        }

        foreach (self::INDEXED_TAG_TABLES as $table) {
            $this->changeAssetTagNullability($table, true, 'index');
        }

        foreach (self::PLAIN_TAG_TABLES as $table) {
            $this->changeAssetTagNullability($table, true);
        }
    }

    public function down(): void
    {
        foreach ([...self::UNIQUE_TAG_TABLES, ...self::INDEXED_TAG_TABLES, ...self::PLAIN_TAG_TABLES] as $table) {
            DB::table($table)->whereNull('asset_tag')->orderBy('id')->chunkById(500, function ($records) use ($table) {
                foreach ($records as $record) {
                    $tag = 'UNTAGGED-'.$record->id;
                    $suffix = 1;
                    while (DB::table($table)->where('asset_tag', $tag)->exists()) {
                        $tag = 'UNTAGGED-'.$record->id.'-'.$suffix++;
                    }

                    DB::table($table)->where('id', $record->id)->update([
                        'asset_tag' => $tag,
                    ]);
                }
            });
        }

        foreach (self::UNIQUE_TAG_TABLES as $table) {
            $this->changeAssetTagNullability($table, false, 'unique');
        }

        foreach (self::INDEXED_TAG_TABLES as $table) {
            $this->changeAssetTagNullability($table, false, 'index');
        }

        foreach (self::PLAIN_TAG_TABLES as $table) {
            $this->changeAssetTagNullability($table, false);
        }
    }

    private function changeAssetTagNullability(string $tableName, bool $nullable, ?string $indexType = null): void
    {
        if ($indexType !== null) {
            Schema::table($tableName, function (Blueprint $table) use ($indexType) {
                if ($indexType === 'unique') {
                    $table->dropUnique(['asset_tag']);
                } else {
                    $table->dropIndex(['asset_tag']);
                }
            });
        }

        Schema::table($tableName, function (Blueprint $table) use ($nullable) {
            $table->string('asset_tag')->nullable($nullable)->change();
        });

        if ($indexType !== null) {
            Schema::table($tableName, function (Blueprint $table) use ($indexType) {
                if ($indexType === 'unique') {
                    $table->unique('asset_tag');
                } else {
                    $table->index('asset_tag');
                }
            });
        }
    }
};
