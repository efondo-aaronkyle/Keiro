<?php

declare(strict_types=1);

namespace App\Domain\Strategies;

use App\Domain\Contracts\ReportExporterInterface;
use App\Domain\DTOs\ExportedFile;
use App\Domain\DTOs\ReportPayload;
use Barryvdh\DomPDF\Facade\Pdf;

final readonly class WeeklyReportPdfExporter implements ReportExporterInterface
{
    public function export(ReportPayload $payload): ExportedFile
    {
        $pdf = Pdf::loadView('reports.weekly-accomplishment', [
            'title' => $payload->title,
            'fromDate' => $payload->fromDate->toDateString(),
            'toDate' => $payload->toDate->toDateString(),
            'timezone' => $payload->timezone,
            'rows' => $payload->rows,
            'metadata' => $payload->metadata,
        ])->setPaper('a4', 'portrait');

        $filename = sprintf(
            'keiro-weekly-report-%s-to-%s.pdf',
            $payload->fromDate->toDateString(),
            $payload->toDate->toDateString(),
        );

        return new ExportedFile(
            filename: $filename,
            mimeType: 'application/pdf',
            contents: $pdf->output(),
        );
    }
}
