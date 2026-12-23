<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Enums\ShiftType;
use App\Models\StandupEntry;
use App\Models\TimeLog;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

final class ReportExportApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_download_dtr_pdf_report(): void
    {
        $user = User::factory()->create(['name' => 'Aaron Intern']);
        $now = CarbonImmutable::parse('2026-12-23T01:00:00Z');

        TimeLog::query()->create([
            'user_id' => $user->id,
            'work_date' => '2026-12-23',
            'clock_in_at' => $now,
            'clock_out_at' => $now->addHours(9),
            'break_minutes' => 60,
            'duration_minutes' => 480,
            'shift_type' => ShiftType::Regular,
            'summary_note' => 'Implemented offline sync engine',
            'client_updated_at' => $now,
        ]);

        Sanctum::actingAs($user);

        $response = $this->get('/api/v1/reports/dtr.pdf?from=2026-12-01&to=2026-12-31');

        $response
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF-', (string) $response->getContent());
    }

    public function test_authenticated_user_can_export_markdown_standups_isolated_to_self(): void
    {
        $owner = User::factory()->create(['name' => 'Aaron Intern']);
        $otherUser = User::factory()->create(['name' => 'Other Intern']);
        $now = CarbonImmutable::parse('2026-12-23T02:00:00Z');

        StandupEntry::query()->create([
            'user_id' => $owner->id,
            'entry_date' => '2026-12-23',
            'yesterday' => 'Finished sync engine tests',
            'today' => 'Ship DTR PDF export',
            'blockers' => 'None',
            'client_updated_at' => $now,
        ]);

        StandupEntry::query()->create([
            'user_id' => $otherUser->id,
            'entry_date' => '2026-12-23',
            'yesterday' => 'SECRET_OTHER_USER_ENTRY',
            'today' => 'SECRET_TODAY',
            'blockers' => 'None',
            'client_updated_at' => $now,
        ]);

        Sanctum::actingAs($owner);

        $response = $this->get('/api/v1/reports/standup.md?from=2026-12-01&to=2026-12-31');

        $response
            ->assertOk()
            ->assertHeader('Content-Type', 'text/markdown; charset=UTF-8');

        $content = (string) $response->getContent();
        $this->assertStringContainsString('# Keiro Standup Summary', $content);
        $this->assertStringContainsString('2026-12-23', $content);
        $this->assertStringContainsString('Finished sync engine tests', $content);
        $this->assertStringContainsString('Ship DTR PDF export', $content);
        $this->assertStringNotContainsString('SECRET_OTHER_USER_ENTRY', $content);
    }
}
