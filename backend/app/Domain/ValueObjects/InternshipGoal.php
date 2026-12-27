<?php

declare(strict_types=1);

namespace App\Domain\ValueObjects;

use Carbon\CarbonImmutable;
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

    /**
     * Projects the calendar finish date by advancing workdays (Mon–Fri) from `$fromDate`
     * while skipping any marked holidays, school days, or excused leaves (`YYYY-MM-DD`).
     *
     * @param  list<string>  $excludedDates
     */
    public function projectedFinishDate(
        CarbonImmutable $fromDate,
        int $dailyTargetMinutes = 480,
        array $excludedDates = [],
    ): ?CarbonImmutable {
        $workdaysNeeded = $this->estimatedWorkdaysRemaining($dailyTargetMinutes);
        if ($workdaysNeeded === 0) {
            return null;
        }

        $excludedLookup = array_fill_keys($excludedDates, true);
        $cursor = $fromDate;
        $counted = 0;
        $safetyGuard = 0;

        while ($counted < $workdaysNeeded && $safetyGuard < 3650) {
            $safetyGuard++;
            $iso = $cursor->toDateString();
            $isWeekend = $cursor->isWeekend();

            if (! $isWeekend && ! isset($excludedLookup[$iso])) {
                $counted++;
                if ($counted >= $workdaysNeeded) {
                    return $cursor;
                }
            }

            $cursor = $cursor->addDay();
        }

        return $cursor;
    }
}
