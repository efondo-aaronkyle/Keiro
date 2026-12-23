<?php

declare(strict_types=1);

namespace App\Domain\DTOs;

use App\Domain\Enums\SyncEntityType;
use App\Domain\Enums\SyncOperation;
use Carbon\CarbonImmutable;

final readonly class SyncMutationData
{
    /**
     * @param  array<string, mixed>  $payload
     */
    public function __construct(
        public string $mutationId,
        public SyncEntityType $entityType,
        public string $entityId,
        public SyncOperation $operation,
        public array $payload,
        public CarbonImmutable $clientUpdatedAt,
    ) {}
}
