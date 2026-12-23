<?php

declare(strict_types=1);

namespace Tests\Feature;

use Tests\TestCase;

final class HealthCheckTest extends TestCase
{
    public function test_health_endpoint_returns_standardized_ok_envelope(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response
            ->assertOk()
            ->assertJsonStructure([
                'ok',
                'data' => [
                    'status',
                    'service',
                    'database',
                    'timestamp',
                ],
            ])
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.status', 'ok')
            ->assertJsonPath('data.service', 'keiro-api')
            ->assertJsonPath('data.database', 'connected');
    }
}
