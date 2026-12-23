<?php

declare(strict_types=1);

namespace App\Domain\Strategies;

use App\Domain\Contracts\ReportExporterInterface;
use App\Domain\DTOs\ExportedFile;
use App\Domain\DTOs\ReportPayload;

final readonly class MarkdownStandupExporter implements ReportExporterInterface
{
    public function export(ReportPayload $payload): ExportedFile
    {
        $internName = is_string($payload->metadata['intern_name'] ?? null)
            ? $payload->metadata['intern_name']
            : 'Intern';

        $lines = [
            "# {$payload->title}",
            '',
            "**Intern:** {$internName}",
            "**Period:** {$payload->fromDate->toDateString()} to {$payload->toDate->toDateString()} ({$payload->timezone})",
            '',
            '---',
            '',
        ];

        if ($payload->rows === []) {
            $lines[] = '_No standup entries recorded for this period._';
        }

        foreach ($payload->rows as $row) {
            $date = is_string($row['entry_date'] ?? null) ? $row['entry_date'] : '';
            $yesterday = is_string($row['yesterday'] ?? null) && $row['yesterday'] !== '' ? $row['yesterday'] : '-';
            $today = is_string($row['today'] ?? null) && $row['today'] !== '' ? $row['today'] : '-';

            $blockers = is_string($row['blockers'] ?? null) && $row['blockers'] !== '' ? $row['blockers'] : 'None';

            $lines[] = "## {$date}";
            $lines[] = "- **Yesterday:** {$yesterday}";
            $lines[] = "- **Today:** {$today}";
            $lines[] = "- **Blockers:** {$blockers}";
            $lines[] = '';
        }

        $filename = sprintf(
            'keiro-standup-%s-to-%s.md',
            $payload->fromDate->toDateString(),
            $payload->toDate->toDateString(),
        );

        return new ExportedFile(
            filename: $filename,
            mimeType: 'text/markdown; charset=UTF-8',
            contents: implode("\n", $lines),
        );
    }
}
