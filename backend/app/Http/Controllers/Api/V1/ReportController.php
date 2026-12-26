<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Services\ReportService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\FinalSummaryReportRequest;
use App\Http\Requests\Api\V1\ReportRangeRequest;
use App\Http\Requests\Api\V1\WeeklyReportRequest;
use App\Models\User;
use Illuminate\Http\Response;

final class ReportController extends Controller
{
    public function __construct(
        private readonly ReportService $reportService,
    ) {}

    public function dtrPdf(ReportRangeRequest $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $file = $this->reportService->exportDtrPdf($user, $request->fromDate(), $request->toDate());

        return response($file->contents, 200, [
            'Content-Type' => $file->mimeType,
            'Content-Disposition' => sprintf('attachment; filename="%s"', $file->filename),
        ]);
    }

    public function standupMarkdown(ReportRangeRequest $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $file = $this->reportService->exportStandupMarkdown($user, $request->fromDate(), $request->toDate());

        return response($file->contents, 200, [
            'Content-Type' => $file->mimeType,
            'Content-Disposition' => sprintf('attachment; filename="%s"', $file->filename),
        ]);
    }

    public function weeklyPdf(WeeklyReportRequest $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $file = $this->reportService->exportWeeklyAccomplishmentPdf(
            user: $user,
            fromDate: $request->fromDate(),
            toDate: $request->toDate(),
            overrides: $request->reportOverrides(),
        );

        return response($file->contents, 200, [
            'Content-Type' => $file->mimeType,
            'Content-Disposition' => sprintf('attachment; filename="%s"', $file->filename),
        ]);
    }

    public function summaryPdf(FinalSummaryReportRequest $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $file = $this->reportService->exportFinalSummaryPdf(
            user: $user,
            overrides: $request->summaryOverrides(),
        );

        return response($file->contents, 200, [
            'Content-Type' => $file->mimeType,
            'Content-Disposition' => sprintf('attachment; filename="%s"', $file->filename),
        ]);
    }
}
