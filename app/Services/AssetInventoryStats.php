<?php

namespace App\Services;

use Illuminate\Database\Eloquent\Builder;

class AssetInventoryStats
{
    public function stock(Builder $query): array
    {
        $counts = (clone $query)->reorder()->toBase()
            ->selectRaw('COUNT(*) AS total')
            ->selectRaw('COUNT(CASE WHEN quantity > 0 AND quantity >= COALESCE(low_stock_threshold, 0) THEN 1 END) AS in_stock')
            ->selectRaw('COUNT(CASE WHEN quantity > 0 AND quantity < COALESCE(low_stock_threshold, 0) THEN 1 END) AS low_count')
            ->selectRaw('COUNT(CASE WHEN quantity = 0 THEN 1 END) AS out_count')
            ->first();

        return [
            'total' => (int) $counts->total,
            'in_stock' => (int) $counts->in_stock,
            'low' => (int) $counts->low_count,
            'out' => (int) $counts->out_count,
        ];
    }

    public function monitors(Builder $query): array
    {
        $stats = array_fill_keys(['total', 'deployed', 'available', 'unavailable', 'out', 'small', 'large'], 0);
        $groups = (clone $query)->reorder()->toBase()
            ->select('screen_size')
            ->selectRaw("CASE
                WHEN status IN ('Out of Service', 'For Repair') THEN 'out'
                WHEN status IN ('Deployed', 'Assigned') OR availability = 'Assigned' OR TRIM(issued_to) <> '' THEN 'deployed'
                WHEN status = 'Available' AND availability = 'Available' THEN 'available'
                ELSE 'unavailable' END AS inventory_state")
            ->selectRaw('COUNT(*) AS units')
            ->groupBy('screen_size', 'inventory_state')
            ->get();

        foreach ($groups as $group) {
            $stats['total'] += $group->units;
            $stats[$group->inventory_state] += $group->units;
            // Sizes are free text, e.g. "21.5 inches". Unknown sizes belong to neither card.
            if (preg_match('/\d+(?:\.\d+)?/', (string) $group->screen_size, $match)) {
                $size = (float) $match[0];
                if ($size > 0 && $size < 22) {
                    $stats['small'] += $group->units;
                } elseif ($size > 22) {
                    $stats['large'] += $group->units;
                }
            }
        }

        return $stats;
    }
}
