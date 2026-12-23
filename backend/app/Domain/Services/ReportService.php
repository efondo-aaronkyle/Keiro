<?php

declare(strict_types=1);

namespace App\Domain\Services;

use App\Domain\DTOs\ExportedFile;
use App\Domain\DTOs\ReportPayload;
use App\Domain\Strategies\MarkdownStandupExporter;
use App\Domain\Strategies\PdfDtrExporter;
use App\Domain\ValueObjects\WorkDuration;
use App\Models\StandupEntry;
use App\Models\TimeLog;
use App\Models\User;
use Carbon\CarbonImmutable;

final readonly class ReportService
{
    public function __construct(
        private InternshipProfileService $profileService,
        private PdfDtrExporter $pdfDtrExporter,
        private MarkdownStandupExporter $markdownStandupExporter,
    ) {}

    public function exportDtrPdf(User $user, CarbonImmutable $fromDate, CarbonImmutable $toDate): ExportedFile
    {
        $profile = $this->profileService->getOrCreateForUser($user);
        $timezone = $profile->timezone ?: 'Asia/Manila';

        $logs = TimeLog::query()
            ->where('user_id', $user->id)
            ->whereBetween('work_date', [$fromDate->toDateString(), $toDate->toDateString()])
            ->orderBy('work_date')
            ->orderBy('clock_in_at')
            ->get();

        $periodMinutes = 0;
        $rows = [];

        foreach ($logs as $log) {
            $periodMinutes += $log->duration_minutes;

            $rows[] = [
                'work_date' => $log->work_date->toDateString(),
                'clock_in_local' => $log->clock_in_at->setTimezone($timezone)->format('H:i'),
                'clock_out_local' => $log->clock_out_at?->setTimezone($timezone)->format('H:i') ?? 'Active',
                'break_minutes' => $log->break_minutes,
                'net_formatted' => WorkDuration::fromMinutes($log->duration_minutes)->toFormattedString(),
                'summary_note' => $log->summary_note,
            ];
        }

        $totalCompletedMinutes = (int) TimeLog::query()
            ->where('user_id', $user->id)
            ->sum('duration_minutes');

        $goal = $profile->toGoal(WorkDuration::fromMinutes($totalCompletedMinutes));

        $payload = new ReportPayload(
            title: 'Keiro OJT Daily Time Record',
            fromDate: $fromDate,
            toDate: $toDate,
            timezone: $timezone,
            rows: $rows,
            metadata: [
                'intern_name' => $user->name,
                'company_name' => $profile->company_name,
                'supervisor_name' => $profile->supervisor_name,
                'role_title' => $profile->role_title,
                'period_total_formatted' => WorkDuration::fromMinutes($periodMinutes)->toFormattedString(),
                'cumulative_formatted' => $goal->completed->toFormattedString(),
                'required_formatted' => $goal->required->toFormattedString(),
                'completion_percent' => $goal->completionPercentage(),
            ],
        );

        return $this->pdfDtrExporter->export($payload);
    }

    public function exportStandupMarkdown(User $user, CarbonImmutable $fromDate, CarbonImmutable $toDate): ExportedFile
    {
        $profile = $this->profileService->getOrCreateForUser($user);
        $timezone = $profile->timezone ?: 'Asia/Manila';

        $entries = StandupEntry::query()
            ->where('user_id', $user->id)
            ->whereBetween('entry_date', [$fromDate->toDateString(), $toDate->toDateString()])
            ->orderBy('entry_date')
            ->get();

        $rows = $entries->map(static fn (StandupEntry $entry): array => [
            'entry_date' => $entry->entry_date->toDateString(),
            'yesterday' => $entry->yesterday,
            'today' => $entry->today,
            'blockers' => $entry->blockers,
        ])->values()->all();

        $payload = new ReportPayload(
            title: 'Keiro Standup Summary',
            fromDate: $fromDate,
            toDate: $toDate,
            timezone: $timezone,
            rows: $rows,
            metadata: [
                'intern_name' => $user->name,
                'company_name' => $profile->company_name,
            ],
        );

        return $this->markdownStandupExporter->export($payload);
    }
}
