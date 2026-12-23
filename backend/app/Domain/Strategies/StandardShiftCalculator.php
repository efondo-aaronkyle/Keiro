<?php

declare(strict_types=1);

namespace App\Domain\Strategies;

use App\Domain\Contracts\ShiftCalculatorInterface;
use App\Domain\ValueObjects\ShiftWindow;
use App\Domain\ValueObjects\WorkDuration;

final readonly class StandardShiftCalculator implements ShiftCalculatorInterface
{
    public function __construct(
        private int $maxRegularMinutes = 480,
    ) {}

    public function calculate(ShiftWindow $window): WorkDuration
    {
        $cappedMinutes = min($window->netDuration()->minutes(), $this->maxRegularMinutes);

        return WorkDuration::fromMinutes($cappedMinutes);
    }
}
