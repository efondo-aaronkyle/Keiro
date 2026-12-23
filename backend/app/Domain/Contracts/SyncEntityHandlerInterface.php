<?php

declare(strict_types=1);

namespace App\Domain\Contracts;

use App\Domain\DTOs\SyncMutationData;
use App\Domain\DTOs\SyncMutationOutcome;
use App\Domain\Enums\SyncEntityType;
use App\Models\User;
use Carbon\CarbonImmutable;

interface SyncEntityHandlerInterface
{
    public function entityType(): SyncEntityType;

    public function apply(User $user, SyncMutationData $mutation): SyncMutationOutcome;

    /**
     * @return list<array<string, mixed>>
     */
    public function pullSince(User $user, ?CarbonImmutable $since): array;
}
