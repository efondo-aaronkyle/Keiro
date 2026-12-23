<?php

declare(strict_types=1);

namespace App\Domain\Contracts;

use App\Domain\DTOs\ExportedFile;
use App\Domain\DTOs\ReportPayload;

interface ReportExporterInterface
{
    public function export(ReportPayload $payload): ExportedFile;
}
