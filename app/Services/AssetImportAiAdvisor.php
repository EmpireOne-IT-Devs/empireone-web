<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * AI advisor for asset imports. Sends sample rows for review and returns
 * per-row module suggestions + warnings for ambiguous rows. Falls back
 * silently when no API key is set.
 */
class AssetImportAiAdvisor
{
    const MODULES = 'system_units, devices, monitors, parts, other_assets, peripherals';
    const ALLOWED_MODULES = ['system_units', 'devices', 'monitors', 'parts', 'other_assets', 'peripherals'];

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

        $sample = array_slice($candidateRows, 0, 40, true);

        $prompt = "You are classifying IT asset inventory rows into modules: " . self::MODULES . ".\n" .
            "Rules: PC/Desktop→system_units, Monitor→monitors, UPS→other_assets, Cellphone/Laptop→parts, Mouse/Keyboard/Headset/Web Cam/Webcam→peripherals.\n" .
            "Rows may use columns like unit, item, device_type, asset_type, type, status, account, remarks.\n" .
            "For each row, return the best module and a short warning if the row has a data problem (missing asset tag, unknown brand, ambiguous unit, conflicting status/account, etc.).\n" .
            "Respond with ONLY a JSON object keyed by row index: {\"0\":{\"module\":\"devices\",\"warning\":null}, ...}.\n\n" .
            "Rows:\n" . json_encode($sample);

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
