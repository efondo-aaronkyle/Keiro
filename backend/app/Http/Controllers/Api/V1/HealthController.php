<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Services\HealthCheckService;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

final class HealthController extends Controller
{
    public function __construct(
        private readonly HealthCheckService $healthCheckService,
    ) {}

    public function __invoke(): JsonResponse
    {
        $result = $this->healthCheckService->check();

        if (! $result->isHealthy()) {
            return response()->json([
                'ok' => false,
                'error' => [
                    'code' => 'SERVICE_UNAVAILABLE',
                    'message' => 'Database connection check failed.',
                ],
                'data' => $result->toArray(),
            ], 503);
        }

        return response()->json([
            'ok' => true,
            'data' => $result->toArray(),
        ]);
    }
}
