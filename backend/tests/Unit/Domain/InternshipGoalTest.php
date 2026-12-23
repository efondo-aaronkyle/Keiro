<?php

declare(strict_types=1);

namespace Tests\Unit\Domain;

use App\Domain\ValueObjects\InternshipGoal;
use App\Domain\ValueObjects\WorkDuration;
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
}
