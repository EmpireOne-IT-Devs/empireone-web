<?php

use Database\Migrations\Support\InventoryColumnMigration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;

require_once __DIR__.'/support/InventoryColumnMigration.php';

return new class extends InventoryColumnMigration
{
    public function up(): void
    {
        $sqlite = DB::connection()->getDriverName() === 'sqlite';
        $this->addMissing(['asset_system_units'], [
            'price' => static function (array $column) use ($sqlite) {
                $type = strtolower($column['type']);

                return $column['nullable'] && $column['default'] === null
                    && (($sqlite && $type === 'numeric')
                        || (preg_match('/^(?:decimal|numeric)\((\d+),\s*2\)(?: unsigned)?$/', $type, $matches)
                            && (int) $matches[1] >= 12));
            },
        ]);
    }

    protected function addColumn(Blueprint $table, string $name): void
    {
        $table->decimal($name, 12, 2)->nullable();
    }

    public function down(): void
    {
        $this->dropCreated(['asset_system_units'], ['price']);
    }
};
