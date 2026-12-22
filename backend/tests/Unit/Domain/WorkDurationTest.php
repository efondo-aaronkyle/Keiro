<?php

declare(strict_types=1);

namespace Tests\Unit\Domain;

use App\Domain\ValueObjects\WorkDuration;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

final class WorkDurationTest extends TestCase
{
    public function test_it_stores_and_formats_integer_minutes_accurately(): void
    {
        $duration = WorkDuration::fromMinutes(495);

        $this->assertSame(495, $duration->minutes());
        $this->assertSame('08h 15m', $duration->toFormattedString());
    }

    public function test_it_adds_durations_immutably(): void
    {
        $morning = WorkDuration::fromMinutes(240);
        $afternoon = WorkDuration::fromMinutes(248);

        $total = $morning->add($afternoon);

        $this->assertSame(240, $morning->minutes());
        $this->assertSame(488, $total->minutes());
        $this->assertSame('08h 08m', $total->toFormattedString());
    }

    public function test_it_rejects_negative_minutes(): void
    {
        $this->expectException(InvalidArgumentException::class);

        WorkDuration::fromMinutes(-1);
    }
}
