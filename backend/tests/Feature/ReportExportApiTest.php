<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Enums\ShiftType;
use App\Domain\Enums\TaskPriority;
use App\Domain\Enums\TaskStatus;
use App\Models\StandupEntry;
use App\Models\Task;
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

    public function test_authenticated_user_can_download_weekly_accomplishment_pdf_report(): void
    {
        $owner = User::factory()->create(['name' => 'Aaron Intern']);
        $otherUser = User::factory()->create(['name' => 'Other Intern']);
        $now = CarbonImmutable::parse('2026-12-23T01:00:00Z');

        TimeLog::query()->create([
            'user_id' => $owner->id,
            'work_date' => '2026-12-23',
            'clock_in_at' => $now,
            'clock_out_at' => $now->addHours(9),
            'break_minutes' => 60,
            'duration_minutes' => 480,
            'shift_type' => ShiftType::Regular,
            'summary_note' => 'Built weekly report exporter',
            'client_updated_at' => $now,
        ]);

        StandupEntry::query()->create([
            'user_id' => $owner->id,
            'entry_date' => '2026-12-23',
            'yesterday' => 'Completed Settings UI polish',
            'today' => 'Ship Weekly Accomplishment PDF',
            'blockers' => 'None',
            'client_updated_at' => $now,
        ]);

        StandupEntry::query()->create([
            'user_id' => $otherUser->id,
            'entry_date' => '2026-12-23',
            'yesterday' => 'OTHER_USER_SECRET',
            'today' => 'OTHER_USER_SECRET',
            'blockers' => 'None',
            'client_updated_at' => $now,
        ]);

        Sanctum::actingAs($owner);

        $response = $this->postJson('/api/v1/reports/weekly.pdf', [
            'from' => '2026-12-21',
            'to' => '2026-12-27',
            'week_label' => 'Week of Dec 21 – Dec 27, 2026',
            'executive_summary' => 'Focused on building the weekly accomplishment report module.',
            'key_accomplishments' => [
                'Implemented WeeklyReportPdfExporter strategy',
                'Added printable A4 PDF template with signature lines',
            ],
            'challenges' => 'Handled timezone-aware weekly range aggregation.',
            'next_week_plan' => 'Build Task Board and integrate standup auto-fill.',
        ]);

        $response
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF-', (string) $response->getContent());
    }

    public function test_weekly_report_rejects_inverted_date_range(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/reports/weekly.pdf', [
            'from' => '2026-12-27',
            'to' => '2026-12-21',
        ])->assertUnprocessable();
    }

    public function test_authenticated_user_can_download_final_internship_summary_pdf(): void
    {
        $owner = User::factory()->create(['name' => 'Aaron Intern']);
        $now = CarbonImmutable::parse('2026-12-26T01:00:00Z');

        TimeLog::query()->create([
            'user_id' => $owner->id,
            'work_date' => '2026-12-26',
            'clock_in_at' => $now,
            'clock_out_at' => $now->addHours(9),
            'break_minutes' => 60,
            'duration_minutes' => 480,
            'shift_type' => ShiftType::Regular,
            'summary_note' => 'Delivered offline PWA reporting',
            'client_updated_at' => $now,
        ]);

        Task::query()->create([
            'user_id' => $owner->id,
            'title' => 'Implement FinalSummaryPdfExporter strategy',
            'description' => 'OOP PDF export',
            'status' => TaskStatus::Done,
            'priority' => TaskPriority::High,
            'completed_at' => $now,
            'client_updated_at' => $now,
        ]);

        Sanctum::actingAs($owner);

        $response = $this->postJson('/api/v1/reports/summary.pdf', [
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-26',
            'overview' => 'Completed full-stack developer internship deliverables.',
            'resume_bullets' => [
                'Built offline-first sync engine with Laravel 12 and Vue 3',
                'Implemented printable PDF report strategies using DomPDF',
            ],
            'skills' => ['Laravel', 'Vue 3', 'TypeScript', 'PostgreSQL'],
            'notable_learnings' => 'Strengthened testing discipline across PHPUnit and Playwright.',
        ]);

        $response
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF-', (string) $response->getContent());
    }

    public function test_final_summary_report_rejects_inverted_date_range(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/reports/summary.pdf', [
            'start_date' => '2026-12-26',
            'end_date' => '2026-12-01',
        ])->assertUnprocessable();
    }
}
