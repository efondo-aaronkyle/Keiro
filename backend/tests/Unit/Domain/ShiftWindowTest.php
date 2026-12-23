<?php

declare(strict_types=1);

namespace Tests\Unit\Domain;

use App\Domain\ValueObjects\ShiftWindow;
use Carbon\CarbonImmutable;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

final class ShiftWindowTest extends TestCase
{
    public function test_it_calculates_gross_and_net_durations_accurately(): void
    {
        $window = new ShiftWindow(
            clockIn: CarbonImmutable::parse('2026-12-23T01:00:00Z'),
            clockOut: CarbonImmutable::parse('2026-12-23T10:15:00Z'),
            breakMinutes: 60,
        );

        $this->assertSame(555, $window->grossDuration()->minutes());
        $this->assertSame(495, $window->netDuration()->minutes());
        $this->assertSame('08h 15m', $window->netDuration()->toFormattedString());
    }

    public function test_it_clamps_net_duration_to_zero_when_break_exceeds_gross(): void
    {
        $window = new ShiftWindow(
            clockIn: CarbonImmutable::parse('2026-12-23T01:00:00Z'),
            clockOut: CarbonImmutable::parse('2026-12-23T01:30:00Z'),
            breakMinutes: 60,
        );

        $this->assertSame(0, $window->netDuration()->minutes());
    }

    public function test_it_rejects_clock_out_before_or_equal_to_clock_in(): void
    {
        $this->expectException(InvalidArgumentException::class);

        new ShiftWindow(
            clockIn: CarbonImmutable::parse('2026-12-23T09:00:00Z'),
            clockOut: CarbonImmutable::parse('2026-12-23T09:00:00Z'),
        );
    }

    public function test_it_rejects_negative_break_minutes(): void
    {
        $this->expectException(InvalidArgumentException::class);

        new ShiftWindow(
            clockIn: CarbonImmutable::parse('2026-12-23T01:00:00Z'),
            clockOut: CarbonImmutable::parse('2026-12-23T02:00:00Z'),
            breakMinutes: -10,
        );
    }
}
