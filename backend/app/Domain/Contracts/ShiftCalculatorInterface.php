<?php

declare(strict_types=1);

namespace App\Domain\Contracts;

use App\Domain\ValueObjects\ShiftWindow;
use App\Domain\ValueObjects\WorkDuration;

interface ShiftCalculatorInterface
{
    public function calculate(ShiftWindow $window): WorkDuration;
}
