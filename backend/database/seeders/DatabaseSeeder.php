<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\InternshipProfile;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

final class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $now = now()->utc();

        $user = User::query()->firstOrCreate(
            ['email' => 'intern@keiro.local'],
            [
                'name' => 'Keiro Intern',
                'password' => Hash::make('Password123!'),
            ],
        );

        InternshipProfile::query()->firstOrCreate(
            ['user_id' => $user->id],
            [
                'company_name' => 'Keiro Engineering Lab',
                'supervisor_name' => 'Senior Engineering Lead',
                'role_title' => 'Full-Stack Developer Intern',
                'required_minutes' => 30000, // 500 hours
                'default_break_minutes' => 60,
                'timezone' => 'Asia/Manila',
                'start_date' => $now->toDateString(),
                'client_updated_at' => $now,
            ],
        );

        foreach (['Laravel', 'Vue 3', 'PostgreSQL', 'PWA', 'Bugfix'] as $tagName) {
            Tag::query()->firstOrCreate(
                [
                    'user_id' => $user->id,
                    'slug' => Str::slug($tagName),
                ],
                [
                    'name' => $tagName,
                ],
            );
        }
    }
}
