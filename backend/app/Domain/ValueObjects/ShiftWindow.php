<?php

declare(strict_types=1);

namespace App\Domain\ValueObjects;

use Carbon\CarbonImmutable;
use InvalidArgumentException;

final readonly class ShiftWindow
{
    public function __construct(
        public CarbonImmutable $clockIn,
        public CarbonImmutable $clockOut,
        public int $breakMinutes = 0,
    ) {
        if ($clockOut->lessThanOrEqualTo($clockIn)) {
            throw new InvalidArgumentException('Clock-out time must be strictly after clock-in time.');
        }

        if ($breakMinutes < 0) {
            throw new InvalidArgumentException('Break minutes cannot be negative.');
        }
    }

    public function grossDuration(): WorkDuration
    {
        $grossMinutes = (int) floor($this->clockIn->diffInSeconds($this->clockOut) / 60);

        return WorkDuration::fromMinutes($grossMinutes);
    }

    public function netDuration(): WorkDuration
    {
        $netMinutes = max(0, $this->grossDuration()->minutes() - $this->breakMinutes);

        return WorkDuration::fromMinutes($netMinutes);
    }
}
