<?php

declare(strict_types=1);

namespace App\Domain\DTOs;

final readonly class SyncMutationOutcome
{
    public function __construct(
        public string $mutationId,
        public string $entityId,
        public string $status, // applied | skipped_duplicate | skipped_conflict | rejected_forbidden
        public ?string $reason = null,
    ) {}

    /**
     * @return array{mutation_id: string, entity_id: string, status: string, reason: string|null}
     */
    public function toArray(): array
    {
        return [
            'mutation_id' => $this->mutationId,
            'entity_id' => $this->entityId,
            'status' => $this->status,
            'reason' => $this->reason,
        ];
    }
}
