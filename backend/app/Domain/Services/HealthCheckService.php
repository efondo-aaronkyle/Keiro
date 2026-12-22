<?php

declare(strict_types=1);

namespace App\Domain\Services;

use App\Domain\DTOs\HealthStatusData;
use Illuminate\Support\Facades\DB;
use Throwable;

final readonly class HealthCheckService
{
    public function check(): HealthStatusData
    {
        $databaseConnected = $this->pingDatabase();

        return new HealthStatusData(
            status: $databaseConnected ? 'ok' : 'degraded',
            service: 'keiro-api',
            database: $databaseConnected ? 'connected' : 'disconnected',
            timestamp: now()->utc()->toIso8601String(),
        );
    }

    private function pingDatabase(): bool
    {
        try {
            DB::select('SELECT 1');

            return true;
        } catch (Throwable) {
            return false;
        }
    }
}
