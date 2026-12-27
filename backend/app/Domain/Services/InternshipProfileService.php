<?php

declare(strict_types=1);

namespace App\Domain\Services;

use App\Models\InternshipProfile;
use App\Models\User;

final readonly class InternshipProfileService
{
    public function getOrCreateForUser(User $user): InternshipProfile
    {
        $now = now()->utc();

        return InternshipProfile::query()->firstOrCreate(
            ['user_id' => $user->id],
            [
                'company_name' => '',
                'supervisor_name' => '',
                'role_title' => 'Software Developer Intern',
                'required_minutes' => 30000,
                'default_break_minutes' => 60,
                'timezone' => 'Asia/Manila',
                'start_date' => $now->toDateString(),
                'excluded_dates' => [],
                'client_updated_at' => $now,
            ],
        );
    }

    /**
     * @param  array{
     *     company_name?: string,
     *     supervisor_name?: string,
     *     role_title?: string,
     *     required_minutes?: int,
     *     default_break_minutes?: int,
     *     timezone?: string,
     *     start_date?: string|null,
     *     excluded_dates?: list<array{date: string, type: string, label: string|null}>
     * }  $attributes
     */
    public function update(InternshipProfile $profile, array $attributes): InternshipProfile
    {
        if (array_key_exists('excluded_dates', $attributes)) {
            $attributes['excluded_dates'] = self::normalizeExcludedDates($attributes['excluded_dates']);
        }

        $profile->fill([
            ...$attributes,
            'client_updated_at' => now()->utc(),
        ]);
        $profile->save();

        return $profile->refresh();
    }

    /**
     * Deduplicates and sanitizes excluded calendar days sorted chronologically.
     *
     * @param  array<mixed>  $raw
     * @return list<array{date: string, type: string, label: string}>
     */
    public static function normalizeExcludedDates(array $raw): array
    {
        $allowedTypes = ['holiday', 'school', 'leave'];
        $byDate = [];

        foreach ($raw as $item) {
            if (! is_array($item)) {
                continue;
            }
            $date = isset($item['date']) && is_string($item['date']) ? trim($item['date']) : '';
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) !== 1) {
                continue;
            }
            $type = isset($item['type']) && is_string($item['type']) && in_array($item['type'], $allowedTypes, true)
                ? $item['type']
                : 'holiday';
            $label = isset($item['label']) && is_string($item['label'])
                ? mb_substr(trim($item['label']), 0, 80)
                : '';

            $byDate[$date] = [
                'date' => $date,
                'type' => $type,
                'label' => $label,
            ];
        }

        ksort($byDate);

        return array_values($byDate);
    }
}
