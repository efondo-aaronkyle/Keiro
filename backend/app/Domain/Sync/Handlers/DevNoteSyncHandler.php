<?php

declare(strict_types=1);

namespace App\Domain\Sync\Handlers;

use App\Domain\Contracts\SyncConflictResolverInterface;
use App\Domain\Contracts\SyncEntityHandlerInterface;
use App\Domain\DTOs\SyncMutationData;
use App\Domain\DTOs\SyncMutationOutcome;
use App\Domain\Enums\NoteCategory;
use App\Domain\Enums\SyncEntityType;
use App\Domain\Enums\SyncOperation;
use App\Models\DevNote;
use App\Models\User;
use Carbon\CarbonImmutable;

final readonly class DevNoteSyncHandler implements SyncEntityHandlerInterface
{
    public function __construct(
        private SyncConflictResolverInterface $conflictResolver,
    ) {}

    public function entityType(): SyncEntityType
    {
        return SyncEntityType::DevNote;
    }

    public function apply(User $user, SyncMutationData $mutation): SyncMutationOutcome
    {
        $existing = DevNote::withTrashed()->find($mutation->entityId);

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
        $record = $existing ?? new DevNote(['id' => $mutation->entityId, 'user_id' => $user->id]);

        if ($record->trashed()) {
            $record->restore();
        }

        $categoryRaw = is_string($payload['category'] ?? null) ? $payload['category'] : NoteCategory::Til->value;
        $category = NoteCategory::tryFrom($categoryRaw) ?? NoteCategory::Til;

        $record->fill([
            'title' => (string) ($payload['title'] ?? 'Untitled Note'),
            'category' => $category,
            'content_markdown' => (string) ($payload['content_markdown'] ?? ''),
            'is_pinned' => (bool) ($payload['is_pinned'] ?? false),
            'client_updated_at' => $mutation->clientUpdatedAt,
        ]);
        $record->user_id = $user->id;
        $record->save();

        return new SyncMutationOutcome($mutation->mutationId, $mutation->entityId, 'applied');
    }

    public function pullSince(User $user, ?CarbonImmutable $since): array
    {
        $query = DevNote::withTrashed()->where('user_id', $user->id);

        if ($since !== null) {
            $query->where('updated_at', '>', $since);
        }

        return $query
            ->orderBy('updated_at', 'desc')
            ->get()
            ->map(static fn (DevNote $note): array => [
                'id' => $note->id,
                'title' => $note->title,
                'category' => $note->category->value,
                'content_markdown' => $note->content_markdown,
                'is_pinned' => $note->is_pinned,
                'client_updated_at' => $note->client_updated_at->toIso8601String(),
                'deleted_at' => $note->deleted_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }
}
