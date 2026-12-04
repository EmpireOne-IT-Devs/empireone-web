<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const TABLES = [
        'asset_devices', 'asset_system_units', 'asset_monitors',
        'asset_peripherals', 'asset_parts', 'asset_other_assets',
    ];

    public function up(): void
    {
        foreach (self::TABLES as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->foreignId('site_id')->nullable()->constrained('sites')->nullOnDelete();
                $table->foreignId('location_id')->nullable()->constrained('locations')->nullOnDelete();
                $table->index('site_id');
                $table->index('location_id');
            });
        }

        $locations = DB::table('locations')->get(['id', 'name'])
            ->groupBy(fn ($location) => mb_strtolower(trim((string) $location->name)));
        $sites = DB::table('sites')->get(['id', 'name', 'location_id'])
            ->groupBy(fn ($site) => mb_strtolower(trim((string) $site->name)));

        foreach (self::TABLES as $tableName) {
            $hasSiteText = !in_array($tableName, ['asset_system_units', 'asset_monitors'], true);
            $columns = $hasSiteText ? ['id', 'location', 'site'] : ['id', 'location'];

            DB::table($tableName)->select($columns)->chunkById(200, function ($assets) use ($tableName, $hasSiteText, $locations, $sites) {
                foreach ($assets as $asset) {
                    $locationText = mb_strtolower(trim((string) $asset->location));
                    $matches = $locationText === '' ? collect() : $locations->get($locationText, collect());
                    $locationId = $matches->count() === 1 ? $matches->first()->id : null;
                    $attributes = ['location_id' => $locationId];

                    // System Units and Monitors store station/desk text, not a reliable site name.
                    $siteText = $hasSiteText ? mb_strtolower(trim((string) $asset->site)) : '';
                    $candidates = $siteText === '' ? collect() : $sites->get($siteText, collect());
                    if ($locationText !== '') {
                        $candidates = $locationId === null
                            ? collect()
                            : $candidates->where('location_id', $locationId);
                    }
                    if ($candidates->count() === 1) {
                        $site = $candidates->first();
                        $attributes['site_id'] = $site->id;
                        $attributes['location_id'] = $site->location_id;
                    }

                    DB::table($tableName)->where('id', $asset->id)->update($attributes);
                }
            });
        }
    }

    public function down(): void
    {
        foreach (array_reverse(self::TABLES) as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->dropForeign(['site_id']);
                $table->dropForeign(['location_id']);
                $table->dropIndex(['site_id']);
                $table->dropIndex(['location_id']);
                $table->dropColumn(['site_id', 'location_id']);
            });
        }
    }
};
