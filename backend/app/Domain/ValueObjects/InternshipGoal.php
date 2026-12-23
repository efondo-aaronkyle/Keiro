<?php

declare(strict_types=1);

namespace App\Domain\ValueObjects;

use InvalidArgumentException;

final readonly class InternshipGoal
{
    public function __construct(
        public WorkDuration $completed,
        public WorkDuration $required,
    ) {
        if ($required->minutes() <= 0) {
            throw new InvalidArgumentException('Required internship duration must be greater than zero.');
        }
    }

    public function remaining(): WorkDuration
    {
        $remainingMinutes = max(0, $this->required->minutes() - $this->completed->minutes());

        return WorkDuration::fromMinutes($remainingMinutes);
    }

    public function completionPercentage(): float
    {
        $percentage = ($this->completed->minutes() / $this->required->minutes()) * 100;

        return min(100.0, round($percentage, 1));
    }

    public function estimatedWorkdaysRemaining(int $dailyTargetMinutes = 480): int
    {
        if ($dailyTargetMinutes <= 0) {
            throw new InvalidArgumentException('Daily target minutes must be greater than zero.');
        }

        $remainingMinutes = $this->remaining()->minutes();
        if ($remainingMinutes === 0) {
            return 0;
        }

        return (int) ceil($remainingMinutes / $dailyTargetMinutes);
    }
}
