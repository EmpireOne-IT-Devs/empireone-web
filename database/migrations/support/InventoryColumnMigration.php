<?php

namespace Database\Migrations\Support;

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

abstract class InventoryColumnMigration extends Migration
{
    private const OWNERSHIP = 'asset_inventory_migration_columns';

    protected function addMissing(array $tables, array $definitions): void
    {
        $missing = [];
        foreach ($tables as $table) {
            $existing = collect(Schema::getColumns($table))->keyBy(fn ($column) => strtolower($column['name']));
            foreach ($definitions as $name => $compatible) {
                $column = $existing->get($name);
                if ($column === null) {
                    $missing[$table][] = $name;
                } elseif ($column['generation'] !== null || ! $compatible($column)) {
                    throw new \RuntimeException("Incompatible existing column {$table}.{$name} ({$column['type']}). Review its definition before migrating.");
                }
            }
        }

        // Rollbacks run in a different process; the schema alone cannot identify pre-existing columns.
        if ($missing && ! Schema::hasTable(self::OWNERSHIP)) {
            Schema::create(self::OWNERSHIP, function (Blueprint $table) {
                $table->string('column_key', 100)->primary();
            });
        }
        foreach ($missing as $table => $names) {
            foreach ($names as $name) {
                Schema::table($table, fn (Blueprint $blueprint) => $this->addColumn($blueprint, $name));
                DB::table(self::OWNERSHIP)->insert(['column_key' => "{$table}.{$name}"]);
            }
        }
    }

    abstract protected function addColumn(Blueprint $table, string $name): void;

    protected function dropCreated(array $tables, array $names): void
    {
        if (! Schema::hasTable(self::OWNERSHIP)) {
            return;
        }

        foreach ($tables as $table) {
            foreach ($names as $name) {
                $record = DB::table(self::OWNERSHIP)->where('column_key', "{$table}.{$name}");
                if (! $record->exists()) {
                    continue;
                }
                if (Schema::hasColumn($table, $name)) {
                    Schema::table($table, fn (Blueprint $blueprint) => $blueprint->dropColumn($name));
                }
                $record->delete();
            }
        }
        if (! DB::table(self::OWNERSHIP)->exists()) {
            Schema::drop(self::OWNERSHIP);
        }
    }
}
