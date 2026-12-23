<?php

declare(strict_types=1);

namespace App\Domain\Enums;

enum ShiftType: string
{
    case Regular = 'regular';
    case Overtime = 'overtime';
}
