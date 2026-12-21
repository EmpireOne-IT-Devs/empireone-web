<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * AI advisor for asset imports. Sends sample rows for review and returns
 * per-row module suggestions + warnings for ambiguous rows. Falls back
 * silently when no API key is set.
 */
class AssetImportAiAdvisor
{
    const MODULES = 'system_units, devices, monitors, parts, other_assets, peripherals';
    const ALLOWED_MODULES = ['system_units', 'devices', 'monitors', 'parts', 'other_assets', 'peripherals'];
    const CLASSIFICATION_FIELDS = ['unit', 'item', 'device_type', 'asset_type', 'type', 'brand', 'model', 'status'];

    public function enabled(): bool
    {
        return !empty(config('services.ai.api_key'));
    }

    /**
     * @param  array<int, array<string, mixed>>  $candidateRows  Rows selected for AI review.
     * @return array<int, array{module: string|null, warning: string|null}>
     */
    public function advise(array $candidateRows): array
    {
        if (!$this->enabled() || empty($candidateRows)) {
            return [];
        }

        $sample = [];
        foreach (array_slice($candidateRows, 0, 40, true) as $index => $row) {
            $row = is_array($row) ? $row : [];
            $safeRow = [];
            foreach (self::CLASSIFICATION_FIELDS as $field) {
                $value = $row[$field] ?? null;
                if (is_scalar($value) && trim((string) $value) !== '') {
                    $safeRow[$field] = Str::substr(trim((string) $value), 0, 150);
                }
            }

            $account = $row['account'] ?? null;
            $safeRow['in_stock'] = is_scalar($account)
                && strtolower(trim((string) $account)) === 'stock';
            $safeRow['has_asset_tag'] = is_scalar($row['asset_tag'] ?? null)
                && trim((string) $row['asset_tag']) !== '';
            $safeRow['has_serial_number'] = is_scalar($row['serial_number'] ?? null)
                && trim((string) $row['serial_number']) !== '';
            $sample[$index] = $safeRow;
        }

        $prompt = "You are classifying IT asset inventory rows into modules: " . self::MODULES . ".\n" .
            "Rules: PC/Desktop→system_units, Monitor→monitors, UPS→other_assets, Cellphone/Laptop→parts, Mouse/Keyboard/Headset/Web Cam/Webcam→peripherals.\n" .
            "Rows contain only classification fields and the flags in_stock, has_asset_tag, and has_serial_number. Never infer or request excluded employee or asset details.\n" .
            "For each row, return the best module and a short warning if the row has a data problem (missing identifiers, unknown brand, ambiguous unit, non-stock item, etc.).\n" .
            "Respond with ONLY a JSON object keyed by row index: {\"0\":{\"module\":\"devices\",\"warning\":null}, ...}.\n\n" .
            "Rows:\n" . json_encode($sample, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);

        try {
            $response = Http::withToken(config('services.ai.api_key'))
                ->timeout(60)
                ->post(config('services.ai.base_url') . '/chat/completions', [
                    'model' => config('services.ai.model', 'gpt-4o-mini'),
                    'messages' => [
                        ['role' => 'system', 'content' => 'You are a precise asset classification assistant. Return only valid JSON.'],
                        ['role' => 'user', 'content' => $prompt],
                    ],
                    'temperature' => 0,
                ]);

            $content = $response->json('choices.0.message.content');
            if (!$content) {
                return [];
            }

            $decoded = json_decode(trim($content), true);
            if (!is_array($decoded)) {
                if (preg_match('/\{[\s\S]*\}/', $content, $matches)) {
                    $decoded = json_decode($matches[0], true);
                }
            }

            if (!is_array($decoded)) {
                return [];
            }

            $result = [];
            foreach ($decoded as $index => $suggestion) {
                if (!is_array($suggestion)) {
                    continue;
                }
                $module = strtolower(trim((string) ($suggestion['module'] ?? '')));
                $warning = trim((string) ($suggestion['warning'] ?? ''));
                $result[$index] = [
                    'module' => in_array($module, self::ALLOWED_MODULES, true) ? $module : null,
                    'warning' => $warning !== '' ? $warning : null,
                ];
            }

            return $result;
        } catch (\Throwable $e) {
            Log::warning('AssetImportAiAdvisor failed: ' . $e->getMessage());
            return [];
        }
    }
}
