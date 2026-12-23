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
     *     start_date?: string|null
     * }  $attributes
     */
    public function update(InternshipProfile $profile, array $attributes): InternshipProfile
    {
        $profile->fill([
            ...$attributes,
            'client_updated_at' => now()->utc(),
        ]);
        $profile->save();

        return $profile->refresh();
    }
}
