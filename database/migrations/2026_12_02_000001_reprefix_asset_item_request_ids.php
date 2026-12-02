<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $this->renamePrefix('IR-', 'ITM-REQ-');
    }

    public function down(): void
    {
        $this->renamePrefix('ITM-REQ-', 'IR-');
    }

    private function renamePrefix(string $from, string $to): void
    {
        $requests = DB::table('asset_item_requests')->whereLike('item_request_id', $from.'%')
            ->orderBy('id')->get(['id', 'item_request_id'])
            ->filter(fn ($request) => preg_match('/^'.preg_quote($from, '/').'\d{6}-\d{4,}$/D', $request->item_request_id) === 1);

        // Check every target before writing: some installations use nontransactional tables.
        foreach ($requests as $request) {
            $target = $to.substr($request->item_request_id, strlen($from));
            if (DB::table('asset_item_requests')->where('item_request_id', $target)->exists()) {
                throw new RuntimeException('Cannot rename item request IDs: target '.$target.' already exists. No IDs were changed.');
            }
        }

        foreach ($requests as $request) {
            $updated = DB::table('asset_item_requests')->where('id', $request->id)
                ->where('item_request_id', $request->item_request_id)
                ->update(['item_request_id' => $to.substr($request->item_request_id, strlen($from))]);
            if ($updated !== 1) {
                throw new RuntimeException('An item request changed during ID conversion. Pause request writes and inspect the IDs before retrying.');
            }
        }
    }
};
