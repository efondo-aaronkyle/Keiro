<?php

declare(strict_types=1);

namespace App\Domain\DTOs;

use Carbon\CarbonImmutable;

final readonly class ReportPayload
{
    /**
     * @param  array<int, array<string, mixed>>  $rows
     * @param  array<string, mixed>  $metadata
     */
    public function __construct(
        public string $title,
        public CarbonImmutable $fromDate,
        public CarbonImmutable $toDate,
        public string $timezone,
        public array $rows,
        public array $metadata = [],
    ) {}
}
