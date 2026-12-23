<?php

declare(strict_types=1);

namespace App\Domain\Contracts;

use Carbon\CarbonImmutable;

interface SyncConflictResolverInterface
{
    /**
     * Returns true when an incoming client mutation should supersede an existing server record.
     */
    public function shouldApply(CarbonImmutable $incomingClientUpdatedAt, CarbonImmutable $existingClientUpdatedAt): bool;
}
