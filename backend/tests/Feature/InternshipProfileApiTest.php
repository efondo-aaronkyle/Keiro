<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Enums\NoteCategory;
use App\Domain\Enums\ShiftType;
use App\Models\DevNote;
use App\Models\InternshipProfile;
use App\Models\StandupEntry;
use App\Models\TimeLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class InternshipProfileApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_view_and_update_internship_profile(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/profile')
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.required_minutes', 30000)
            ->assertJsonPath('data.timezone', 'Asia/Manila');

        $this->putJson('/api/v1/profile', [
            'company_name' => 'Acme Engineering',
            'supervisor_name' => 'Jane Doe',
            'role_title' => 'Backend Developer Intern',
            'required_minutes' => 29160, // 486 hours
            'default_break_minutes' => 45,
            'timezone' => 'Asia/Manila',
            'start_date' => '2026-01-12',
        ])
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.company_name', 'Acme Engineering')
            ->assertJsonPath('data.required_minutes', 29160)
            ->assertJsonPath('data.default_break_minutes', 45);
    }

    public function test_profile_update_rejects_invalid_timezone_and_negative_minutes(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->putJson('/api/v1/profile', [
            'required_minutes' => 0,
            'default_break_minutes' => -15,
            'timezone' => 'Mars/Olympus',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('ok', false)
            ->assertJsonPath('error.code', 'VALIDATION_ERROR')
            ->assertJsonStructure([
                'error' => [
                    'fieldErrors' => ['required_minutes', 'default_break_minutes', 'timezone'],
                ],
            ]);
    }

    public function test_ownership_policies_strictly_block_cross_user_access(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $now = now()->utc();

        $profile = InternshipProfile::query()->create([
            'user_id' => $owner->id,
            'required_minutes' => 30000,
            'default_break_minutes' => 60,
            'timezone' => 'Asia/Manila',
            'client_updated_at' => $now,
        ]);

        $timeLog = TimeLog::query()->create([
            'user_id' => $owner->id,
            'work_date' => $now->toDateString(),
            'clock_in_at' => $now->subHours(8),
            'clock_out_at' => $now,
            'break_minutes' => 60,
            'duration_minutes' => 420,
            'shift_type' => ShiftType::Regular,
            'summary_note' => 'Shipped auth endpoints',
            'client_updated_at' => $now,
        ]);

        $standup = StandupEntry::query()->create([
            'user_id' => $owner->id,
            'entry_date' => $now->toDateString(),
            'yesterday' => 'Built migrations',
            'today' => 'Write policy tests',
            'blockers' => '',
            'client_updated_at' => $now,
        ]);

        $note = DevNote::query()->create([
            'user_id' => $owner->id,
            'title' => 'Prevent IDOR with Policies',
            'category' => NoteCategory::Architecture,
            'content_markdown' => 'Always verify `$model->user_id === $user->id`.',
            'is_pinned' => true,
            'client_updated_at' => $now,
        ]);

        $this->assertTrue(Gate::forUser($owner)->allows('update', $profile));
        $this->assertTrue(Gate::forUser($owner)->allows('delete', $timeLog));
        $this->assertTrue(Gate::forUser($owner)->allows('delete', $standup));
        $this->assertTrue(Gate::forUser($owner)->allows('delete', $note));

        $this->assertTrue(Gate::forUser($intruder)->denies('view', $profile));
        $this->assertTrue(Gate::forUser($intruder)->denies('update', $profile));
        $this->assertTrue(Gate::forUser($intruder)->denies('view', $timeLog));
        $this->assertTrue(Gate::forUser($intruder)->denies('update', $timeLog));
        $this->assertTrue(Gate::forUser($intruder)->denies('delete', $timeLog));
        $this->assertTrue(Gate::forUser($intruder)->denies('view', $standup));
        $this->assertTrue(Gate::forUser($intruder)->denies('delete', $standup));
        $this->assertTrue(Gate::forUser($intruder)->denies('view', $note));
        $this->assertTrue(Gate::forUser($intruder)->denies('delete', $note));
    }
}
