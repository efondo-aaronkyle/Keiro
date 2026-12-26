<?php

declare(strict_types=1);

namespace Tests\Unit\Domain;

use App\Domain\Contracts\ReportExporterInterface;
use App\Domain\Strategies\FinalSummaryPdfExporter;
use App\Domain\Strategies\LastWriteWinsResolver;
use App\Domain\Strategies\OvertimeAwareShiftCalculator;
use App\Domain\Strategies\StandardShiftCalculator;
use App\Domain\Strategies\WeeklyReportPdfExporter;
use App\Domain\ValueObjects\ShiftWindow;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\TestCase;

final class StrategiesTest extends TestCase
{
    public function test_standard_shift_calculator_caps_at_regular_limit(): void
    {
        $calculator = new StandardShiftCalculator(maxRegularMinutes: 480);
        $window = new ShiftWindow(
            clockIn: CarbonImmutable::parse('2026-12-23T00:00:00Z'),
            clockOut: CarbonImmutable::parse('2026-12-23T11:00:00Z'),
            breakMinutes: 60, // 600m net
        );

        $this->assertSame(480, $calculator->calculate($window)->minutes());
    }

    public function test_overtime_aware_shift_calculator_computes_full_and_overtime_minutes(): void
    {
        $calculator = new OvertimeAwareShiftCalculator(standardThresholdMinutes: 480);
        $window = new ShiftWindow(
            clockIn: CarbonImmutable::parse('2026-12-23T00:00:00Z'),
            clockOut: CarbonImmutable::parse('2026-12-23T10:30:00Z'),
            breakMinutes: 60, // 570m net -> 90m OT
        );

        $this->assertSame(570, $calculator->calculate($window)->minutes());
        $this->assertSame(90, $calculator->overtimeDuration($window)->minutes());
    }

    public function test_last_write_wins_resolver_compares_client_timestamps_deterministically(): void
    {
        $resolver = new LastWriteWinsResolver;
        $existing = CarbonImmutable::parse('2026-12-23T10:00:00Z');

        $this->assertTrue($resolver->shouldApply(CarbonImmutable::parse('2026-12-23T10:00:01Z'), $existing));
        $this->assertTrue($resolver->shouldApply(CarbonImmutable::parse('2026-12-23T10:00:00Z'), $existing));
        $this->assertFalse($resolver->shouldApply(CarbonImmutable::parse('2026-12-23T09:59:59Z'), $existing));
    }

    public function test_weekly_report_pdf_exporter_implements_report_exporter_interface(): void
    {
        $exporter = new WeeklyReportPdfExporter;
        $this->assertInstanceOf(ReportExporterInterface::class, $exporter);
    }

    public function test_final_summary_pdf_exporter_implements_report_exporter_interface(): void
    {
        $exporter = new FinalSummaryPdfExporter;
        $this->assertInstanceOf(ReportExporterInterface::class, $exporter);
    }
}
