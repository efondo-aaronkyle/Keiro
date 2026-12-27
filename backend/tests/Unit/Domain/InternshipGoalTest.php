<?php

declare(strict_types=1);

namespace Tests\Unit\Domain;

use App\Domain\ValueObjects\InternshipGoal;
use App\Domain\ValueObjects\WorkDuration;
use Carbon\CarbonImmutable;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

final class InternshipGoalTest extends TestCase
{
    public function test_it_computes_remaining_percentage_and_workdays(): void
    {
        $goal = new InternshipGoal(
            completed: WorkDuration::fromMinutes(20550), // 342.5h
            required: WorkDuration::fromMinutes(30000),  // 500h
        );

        $this->assertSame(9450, $goal->remaining()->minutes());
        $this->assertSame(68.5, $goal->completionPercentage());
        $this->assertSame(20, $goal->estimatedWorkdaysRemaining(480));
    }

    public function test_it_clamps_completion_when_goal_is_exceeded(): void
    {
        $goal = new InternshipGoal(
            completed: WorkDuration::fromMinutes(32000),
            required: WorkDuration::fromMinutes(30000),
        );

        $this->assertSame(0, $goal->remaining()->minutes());
        $this->assertSame(100.0, $goal->completionPercentage());
        $this->assertSame(0, $goal->estimatedWorkdaysRemaining());
    }

    public function test_it_rejects_zero_required_minutes(): void
    {
        $this->expectException(InvalidArgumentException::class);

        new InternshipGoal(
            completed: WorkDuration::zero(),
            required: WorkDuration::zero(),
        );
    }

    public function test_it_projects_finish_date_skipping_weekends_and_excluded_days(): void
    {
        // 3 remaining workdays (24h = 1440m) starting Thursday Dec 24, 2026:
        // Thu Dec 24 (day 1), Fri Dec 25 (Holiday -> skipped), Sat/Sun Dec 26-27 (weekend -> skipped),
        // Mon Dec 28 (day 2), Tue Dec 29 (School Day -> skipped), Wed Dec 30 (day 3 -> finish!)
        $goal = new InternshipGoal(
            completed: WorkDuration::fromMinutes(28560),
            required: WorkDuration::fromMinutes(30000),
        );

        $projected = $goal->projectedFinishDate(
            fromDate: CarbonImmutable::parse('2026-12-24'),
            dailyTargetMinutes: 480,
            excludedDates: ['2026-12-25', '2026-12-29'],
        );

        $this->assertNotNull($projected);
        $this->assertSame('2026-12-30', $projected->toDateString());
    }
}
