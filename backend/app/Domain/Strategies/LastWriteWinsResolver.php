<?php

declare(strict_types=1);

namespace App\Domain\Strategies;

use App\Domain\Contracts\SyncConflictResolverInterface;
use Carbon\CarbonImmutable;

final readonly class LastWriteWinsResolver implements SyncConflictResolverInterface
{
    public function shouldApply(
        CarbonImmutable $incomingClientUpdatedAt,
        CarbonImmutable $existingClientUpdatedAt,
    ): bool {
        // Equal or newer client timestamps win deterministically across multi-device sync retries
        return $incomingClientUpdatedAt->greaterThanOrEqualTo($existingClientUpdatedAt);
    }
}
