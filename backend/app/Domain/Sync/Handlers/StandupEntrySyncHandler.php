<?php

declare(strict_types=1);

namespace App\Domain\Sync\Handlers;

use App\Domain\Contracts\SyncConflictResolverInterface;
use App\Domain\Contracts\SyncEntityHandlerInterface;
use App\Domain\DTOs\SyncMutationData;
use App\Domain\DTOs\SyncMutationOutcome;
use App\Domain\Enums\SyncEntityType;
use App\Domain\Enums\SyncOperation;
use App\Models\StandupEntry;
use App\Models\User;
use Carbon\CarbonImmutable;

final readonly class StandupEntrySyncHandler implements SyncEntityHandlerInterface
{
    public function __construct(
        private SyncConflictResolverInterface $conflictResolver,
    ) {}

    public function entityType(): SyncEntityType
    {
        return SyncEntityType::StandupEntry;
    }

    public function apply(User $user, SyncMutationData $mutation): SyncMutationOutcome
    {
        $existing = StandupEntry::withTrashed()->find($mutation->entityId);

        if ($existing !== null && $existing->user_id !== $user->id) {
            return new SyncMutationOutcome(
                mutationId: $mutation->mutationId,
                entityId: $mutation->entityId,
                status: 'rejected_forbidden',
                reason: 'Entity belongs to another user.',
            );
        }

        if ($existing !== null && ! $this->conflictResolver->shouldApply($mutation->clientUpdatedAt, $existing->client_updated_at)) {
            return new SyncMutationOutcome(
                mutationId: $mutation->mutationId,
                entityId: $mutation->entityId,
                status: 'skipped_conflict',
                reason: 'Server has a newer client_updated_at timestamp.',
            );
        }

        if ($mutation->operation === SyncOperation::Delete) {
            if ($existing !== null) {
                $existing->client_updated_at = $mutation->clientUpdatedAt;
                $existing->save();
                $existing->delete();
            }

            return new SyncMutationOutcome($mutation->mutationId, $mutation->entityId, 'applied');
        }

        $payload = $mutation->payload;
        $record = $existing ?? new StandupEntry(['id' => $mutation->entityId, 'user_id' => $user->id]);

        if ($record->trashed()) {
            $record->restore();
        }

        $record->fill([
            'entry_date' => (string) ($payload['entry_date'] ?? $mutation->clientUpdatedAt->toDateString()),
            'yesterday' => (string) ($payload['yesterday'] ?? ''),
            'today' => (string) ($payload['today'] ?? ''),
            'blockers' => (string) ($payload['blockers'] ?? ''),
            'client_updated_at' => $mutation->clientUpdatedAt,
        ]);
        $record->user_id = $user->id;
        $record->save();

        return new SyncMutationOutcome($mutation->mutationId, $mutation->entityId, 'applied');
    }

    public function pullSince(User $user, ?CarbonImmutable $since): array
    {
        $query = StandupEntry::withTrashed()->where('user_id', $user->id);

        if ($since !== null) {
            $query->where('updated_at', '>', $since);
        }

        return $query
            ->orderBy('entry_date', 'desc')
            ->get()
            ->map(static fn (StandupEntry $entry): array => [
                'id' => $entry->id,
                'entry_date' => $entry->entry_date->toDateString(),
                'yesterday' => $entry->yesterday,
                'today' => $entry->today,
                'blockers' => $entry->blockers,
                'client_updated_at' => $entry->client_updated_at->toIso8601String(),
                'deleted_at' => $entry->deleted_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }
}
