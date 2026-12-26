<?php

declare(strict_types=1);

namespace App\Domain\Services;

use App\Domain\DTOs\ExportedFile;
use App\Domain\DTOs\ReportPayload;
use App\Domain\Enums\TaskStatus;
use App\Domain\Strategies\FinalSummaryPdfExporter;
use App\Domain\Strategies\MarkdownStandupExporter;
use App\Domain\Strategies\PdfDtrExporter;
use App\Domain\Strategies\WeeklyReportPdfExporter;
use App\Domain\ValueObjects\WorkDuration;
use App\Models\DevNote;
use App\Models\StandupEntry;
use App\Models\Task;
use App\Models\TimeLog;
use App\Models\User;
use Carbon\CarbonImmutable;

final readonly class ReportService
{
    public function __construct(
        private InternshipProfileService $profileService,
        private PdfDtrExporter $pdfDtrExporter,
        private MarkdownStandupExporter $markdownStandupExporter,
        private WeeklyReportPdfExporter $weeklyReportPdfExporter,
        private FinalSummaryPdfExporter $finalSummaryPdfExporter,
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

    /**
     * @param  array{
     *   week_label?: ?string,
     *   executive_summary?: ?string,
     *   key_accomplishments?: ?list<string>,
     *   challenges?: ?string,
     *   next_week_plan?: ?string
     * }  $overrides
     */
    public function exportWeeklyAccomplishmentPdf(
        User $user,
        CarbonImmutable $fromDate,
        CarbonImmutable $toDate,
        array $overrides = [],
    ): ExportedFile {
        $profile = $this->profileService->getOrCreateForUser($user);
        $timezone = $profile->timezone ?: 'Asia/Manila';
        $fromStr = $fromDate->toDateString();
        $toStr = $toDate->toDateString();

        $logs = TimeLog::query()
            ->where('user_id', $user->id)
            ->whereBetween('work_date', [$fromStr, $toStr])
            ->orderBy('work_date')
            ->orderBy('clock_in_at')
            ->get();

        $standups = StandupEntry::query()
            ->where('user_id', $user->id)
            ->whereBetween('entry_date', [$fromStr, $toStr])
            ->orderBy('entry_date')
            ->get()
            ->keyBy(static fn (StandupEntry $entry): string => $entry->entry_date->toDateString());

        /** @var array<string, array{minutes: int, notes: list<string>}> $byDate */
        $byDate = [];
        $weekMinutes = 0;

        foreach ($logs as $log) {
            $dateKey = $log->work_date->toDateString();
            $weekMinutes += $log->duration_minutes;

            if (! isset($byDate[$dateKey])) {
                $byDate[$dateKey] = ['minutes' => 0, 'notes' => []];
            }

            $byDate[$dateKey]['minutes'] += $log->duration_minutes;
            $note = trim($log->summary_note);
            if ($note !== '') {
                $byDate[$dateKey]['notes'][] = $note;
            }
        }

        foreach ($standups as $dateKey => $standup) {
            if (! isset($byDate[$dateKey])) {
                $byDate[$dateKey] = ['minutes' => 0, 'notes' => []];
            }
        }

        ksort($byDate);

        $rows = [];
        $autoAccomplishments = [];
        $autoChallenges = [];
        $daysWorked = 0;

        foreach ($byDate as $dateKey => $dayData) {
            if ($dayData['minutes'] > 0) {
                $daysWorked++;
            }

            /** @var ?StandupEntry $standup */
            $standup = $standups->get($dateKey);
            $parts = $dayData['notes'];

            if ($standup !== null) {
                $todayText = trim($standup->today);
                if ($todayText !== '' && ! in_array($todayText, $parts, true)) {
                    $parts[] = $todayText;
                }

                $blockerText = trim($standup->blockers);
                if ($blockerText !== '' && strtolower($blockerText) !== 'none') {
                    $autoChallenges[] = $blockerText;
                }
            }

            foreach ($parts as $part) {
                if (! in_array($part, $autoAccomplishments, true)) {
                    $autoAccomplishments[] = $part;
                }
            }

            $parsedDate = CarbonImmutable::createFromFormat('Y-m-d', $dateKey, 'UTC');

            $rows[] = [
                'date' => $dateKey,
                'weekday' => $parsedDate !== null ? $parsedDate->format('D') : '',
                'hours_formatted' => WorkDuration::fromMinutes($dayData['minutes'])->toFormattedString(),
                'activity' => implode(' · ', $parts),
            ];
        }

        $totalCompletedMinutes = (int) TimeLog::query()
            ->where('user_id', $user->id)
            ->sum('duration_minutes');

        $goal = $profile->toGoal(WorkDuration::fromMinutes($totalCompletedMinutes));

        $accomplishments = ($overrides['key_accomplishments'] ?? null) !== null
            ? $overrides['key_accomplishments']
            : $autoAccomplishments;

        $challenges = ($overrides['challenges'] ?? null) !== null && $overrides['challenges'] !== ''
            ? $overrides['challenges']
            : implode("\n", array_values(array_unique($autoChallenges)));

        $payload = new ReportPayload(
            title: 'Keiro Weekly Accomplishment Report',
            fromDate: $fromDate,
            toDate: $toDate,
            timezone: $timezone,
            rows: $rows,
            metadata: [
                'intern_name' => $user->name,
                'company_name' => $profile->company_name,
                'supervisor_name' => $profile->supervisor_name,
                'role_title' => $profile->role_title,
                'week_label' => $overrides['week_label'] ?? null,
                'week_total_formatted' => WorkDuration::fromMinutes($weekMinutes)->toFormattedString(),
                'days_worked' => $daysWorked,
                'cumulative_formatted' => $goal->completed->toFormattedString(),
                'required_formatted' => $goal->required->toFormattedString(),
                'completion_percent' => $goal->completionPercentage(),
                'executive_summary' => $overrides['executive_summary'] ?? null,
                'key_accomplishments' => $accomplishments,
                'challenges' => $challenges,
                'next_week_plan' => $overrides['next_week_plan'] ?? null,
            ],
        );

        return $this->weeklyReportPdfExporter->export($payload);
    }

    /**
     * @param  array{
     *   start_date?: ?string,
     *   end_date?: ?string,
     *   overview?: ?string,
     *   resume_bullets?: ?list<string>,
     *   skills?: ?list<string>,
     *   notable_learnings?: ?string
     * }  $overrides
     */
    public function exportFinalSummaryPdf(User $user, array $overrides = []): ExportedFile
    {
        $profile = $this->profileService->getOrCreateForUser($user);
        $timezone = $profile->timezone ?: 'Asia/Manila';

        $logs = TimeLog::query()
            ->where('user_id', $user->id)
            ->orderBy('work_date')
            ->get();

        $standupsCount = StandupEntry::query()
            ->where('user_id', $user->id)
            ->count();

        $notes = DevNote::query()
            ->where('user_id', $user->id)
            ->orderByDesc('client_updated_at')
            ->get();

        $completedTasks = Task::query()
            ->where('user_id', $user->id)
            ->where('status', TaskStatus::Done->value)
            ->orderByDesc('completed_at')
            ->get();

        $totalMinutes = 0;
        $uniqueDates = [];
        foreach ($logs as $log) {
            $totalMinutes += $log->duration_minutes;
            $uniqueDates[$log->work_date->toDateString()] = true;
        }

        $goal = $profile->toGoal(WorkDuration::fromMinutes($totalMinutes));

        $todayUtc = CarbonImmutable::now($timezone)->startOfDay();
        $firstLogDate = $logs->first()?->work_date;
        $lastLogDate = $logs->last()?->work_date;

        $fromDate = $this->parseDateOrFallback(
            $overrides['start_date'] ?? null,
            $profile->start_date !== null
                ? CarbonImmutable::parse($profile->start_date->toDateString(), 'UTC')
                : ($firstLogDate !== null
                    ? CarbonImmutable::parse($firstLogDate->toDateString(), 'UTC')
                    : $todayUtc),
        );

        $toDate = $this->parseDateOrFallback(
            $overrides['end_date'] ?? null,
            $lastLogDate !== null
                ? CarbonImmutable::parse($lastLogDate->toDateString(), 'UTC')
                : $todayUtc,
        );

        if ($toDate->lessThan($fromDate)) {
            $toDate = $fromDate;
        }

        $autoBullets = [];
        foreach ($completedTasks->take(8) as $task) {
            $title = trim($task->title);
            if ($title !== '' && ! in_array($title, $autoBullets, true)) {
                $autoBullets[] = $title;
            }
        }

        $resumeBullets = ($overrides['resume_bullets'] ?? null) !== null
            ? $overrides['resume_bullets']
            : $autoBullets;

        $skills = ($overrides['skills'] ?? null) !== null
            ? $overrides['skills']
            : [];

        $payload = new ReportPayload(
            title: 'Keiro Final Internship Summary Report',
            fromDate: $fromDate,
            toDate: $toDate,
            timezone: $timezone,
            rows: [],
            metadata: [
                'intern_name' => $user->name,
                'company_name' => $profile->company_name,
                'supervisor_name' => $profile->supervisor_name,
                'role_title' => $profile->role_title,
                'cumulative_formatted' => $goal->completed->toFormattedString(),
                'required_formatted' => $goal->required->toFormattedString(),
                'completion_percent' => $goal->completionPercentage(),
                'days_worked' => count($uniqueDates),
                'shifts_count' => $logs->count(),
                'completed_tasks_count' => $completedTasks->count(),
                'standups_count' => $standupsCount,
                'notes_count' => $notes->count(),
                'overview' => $overrides['overview'] ?? null,
                'resume_bullets' => $resumeBullets,
                'skills' => $skills,
                'notable_learnings' => $overrides['notable_learnings'] ?? null,
            ],
        );

        return $this->finalSummaryPdfExporter->export($payload);
    }

    private function parseDateOrFallback(?string $dateStr, CarbonImmutable $fallback): CarbonImmutable
    {
        if ($dateStr === null || $dateStr === '') {
            return $fallback;
        }

        return CarbonImmutable::createFromFormat('Y-m-d', $dateStr, 'UTC')?->startOfDay() ?? $fallback;
    }
}
