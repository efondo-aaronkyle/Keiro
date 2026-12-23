<?php

declare(strict_types=1);

namespace App\Domain\DTOs;

final readonly class HealthStatusData
{
    public function __construct(
        public string $status,
        public string $service,
        public string $database,
        public string $timestamp,
    ) {}

    public function isHealthy(): bool
    {
        return $this->status === 'ok' && $this->database === 'connected';
    }

    /**
     * @return array{status: string, service: string, database: string, timestamp: string}
     */
    public function toArray(): array
    {
        return [
            'status' => $this->status,
            'service' => $this->service,
            'database' => $this->database,
            'timestamp' => $this->timestamp,
        ];
    }
}
