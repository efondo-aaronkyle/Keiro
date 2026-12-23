<?php

declare(strict_types=1);

namespace App\Domain\Strategies;

use App\Domain\Contracts\ShiftCalculatorInterface;
use App\Domain\ValueObjects\ShiftWindow;
use App\Domain\ValueObjects\WorkDuration;

final readonly class OvertimeAwareShiftCalculator implements ShiftCalculatorInterface
{
    public function __construct(
        private int $standardThresholdMinutes = 480,
    ) {}

    public function calculate(ShiftWindow $window): WorkDuration
    {
        return $window->netDuration();
    }

    public function overtimeDuration(ShiftWindow $window): WorkDuration
    {
        $overtimeMinutes = max(0, $window->netDuration()->minutes() - $this->standardThresholdMinutes);

        return WorkDuration::fromMinutes($overtimeMinutes);
    }
}
