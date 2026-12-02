<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Databases set up from a manual import already have some of these columns, so add only the missing ones.
        $missing = fn (string $column) => ! Schema::hasColumn('leave_requests', $column);

        Schema::table('leave_requests', function (Blueprint $table) use ($missing) {
            if ($missing('approved_by')) {
                $table->foreignId('approved_by')->nullable()->after('status')->constrained('users')->nullOnDelete();
            }
            if ($missing('approved_at')) {
                $table->timestamp('approved_at')->nullable()->after('approved_by');
            }
            if ($missing('declined_by')) {
                $table->foreignId('declined_by')->nullable()->after('approved_at')->constrained('users')->nullOnDelete();
            }
            if ($missing('declined_at')) {
                $table->timestamp('declined_at')->nullable()->after('declined_by');
            }
            if ($missing('supervisor_note')) {
                $table->text('supervisor_note')->nullable()->after('declined_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('leave_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('approved_by');
            $table->dropConstrainedForeignId('declined_by');
            $table->dropColumn(['approved_at', 'declined_at', 'supervisor_note']);
        });
    }
};
