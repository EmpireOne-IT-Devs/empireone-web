<?php

use Database\Migrations\Support\InventoryColumnMigration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;

require_once __DIR__.'/support/InventoryColumnMigration.php';

return new class extends InventoryColumnMigration
{
    private const TABLES = [
        'asset_devices', 'asset_monitors', 'asset_system_units',
        'asset_other_assets', 'asset_parts', 'asset_peripherals',
    ];

    public function up(): void
    {
        $sqlite = DB::connection()->getDriverName() === 'sqlite';
        $this->addMissing(self::TABLES, [
            'import_source' => fn ($column) => $column['nullable'] && $column['default'] === null
                && in_array($column['type_name'], $sqlite ? ['text', 'json'] : ['json'], true),
            'import_hold' => fn ($column) => ! $column['nullable']
                && $column['type_name'] === 'tinyint' && trim((string) $column['default'], "'") === '0',
        ]);
    }

    protected function addColumn(Blueprint $table, string $name): void
    {
        if ($name === 'import_source') {
            $table->json($name)->nullable();
        } else {
            $table->boolean($name)->default(false);
        }
    }

    public function down(): void
    {
        $this->dropCreated(self::TABLES, ['import_source', 'import_hold']);
    }
};
