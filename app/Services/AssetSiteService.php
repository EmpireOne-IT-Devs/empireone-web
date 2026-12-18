<?php

namespace App\Services;

use App\Models\Site;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

class AssetSiteService
{
    public function attributes(array $values, ?Model $asset = null): array
    {
        $hasSelection = array_key_exists('siteId', $values);
        $siteId = $hasSelection ? $values['siteId'] : $asset?->site_id;
        unset($values['siteId'], $values['site_id'], $values['location_id'], $values['locationId']);

        if (! $hasSelection) {
            if ($asset?->site_id !== null) {
                unset($values['location']);
            }

            return $values;
        }

        if ($asset && $this->sameId($siteId, $asset->site_id)) {
            unset($values['location']);

            return $values;
        }

        if ($siteId === null) {
            return [...$values, 'site_id' => null, 'location_id' => null];
        }

        $site = Site::with('location')->find($siteId);
        if ($site === null) {
            throw ValidationException::withMessages(['siteId' => 'The selected site is invalid.']);
        }

        return [
            ...$values,
            'site_id' => $site->id,
            'location_id' => $site->location_id,
            'location' => $site->location?->name,
        ];
    }

    private function sameId(mixed $left, mixed $right): bool
    {
        if ($left === null || $right === null || $left === '' || $right === '') {
            return ($left === null || $left === '') && ($right === null || $right === '');
        }

        return (string) $left === (string) $right;
    }
}
