<?php

declare(strict_types=1);

namespace App\Domain\Sync\Handlers;

use App\Domain\Contracts\SyncConflictResolverInterface;
use App\Domain\Contracts\SyncEntityHandlerInterface;
use App\Domain\DTOs\SyncMutationData;
use App\Domain\DTOs\SyncMutationOutcome;
use App\Domain\Enums\SyncEntityType;
use App\Domain\Enums\SyncOperation;
use App\Domain\Enums\TaskPriority;
use App\Domain\Enums\TaskStatus;
use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;

final readonly class TaskSyncHandler implements SyncEntityHandlerInterface
{
    public function __construct(
        private SyncConflictResolverInterface $conflictResolver,
    ) {}

    public function entityType(): SyncEntityType
    {
        return SyncEntityType::Task;
    }

    public function apply(User $user, SyncMutationData $mutation): SyncMutationOutcome
    {
        $existing = Task::withTrashed()->find($mutation->entityId);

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
        $record = $existing ?? new Task(['id' => $mutation->entityId, 'user_id' => $user->id]);

        if ($record->trashed()) {
            $record->restore();
        }

        $statusRaw = is_string($payload['status'] ?? null) ? $payload['status'] : TaskStatus::Todo->value;
        $status = TaskStatus::tryFrom($statusRaw) ?? TaskStatus::Todo;

        $priorityRaw = is_string($payload['priority'] ?? null) ? $payload['priority'] : TaskPriority::Medium->value;
        $priority = TaskPriority::tryFrom($priorityRaw) ?? TaskPriority::Medium;

        $dueDateRaw = $payload['due_date'] ?? null;
        $dueDate = is_string($dueDateRaw) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $dueDateRaw) === 1
            ? $dueDateRaw
            : null;

        $completedAtRaw = $payload['completed_at'] ?? null;
        $completedAt = null;
        if ($status === TaskStatus::Done) {
            $completedAt = is_string($completedAtRaw) && $completedAtRaw !== ''
                ? CarbonImmutable::parse($completedAtRaw)->utc()
                : $mutation->clientUpdatedAt;
        }

        $record->fill([
            'title' => trim((string) ($payload['title'] ?? '')) ?: 'Untitled Task',
            'description' => (string) ($payload['description'] ?? ''),
            'status' => $status,
            'priority' => $priority,
            'due_date' => $dueDate,
            'completed_at' => $completedAt,
            'client_updated_at' => $mutation->clientUpdatedAt,
        ]);
        $record->user_id = $user->id;
        $record->save();

        return new SyncMutationOutcome($mutation->mutationId, $mutation->entityId, 'applied');
    }

    public function pullSince(User $user, ?CarbonImmutable $since): array
    {
        $query = Task::withTrashed()->where('user_id', $user->id);

        if ($since !== null) {
            $query->where('updated_at', '>', $since);
        }

        return $query
            ->orderBy('updated_at', 'desc')
            ->get()
            ->map(static fn (Task $task): array => [
                'id' => $task->id,
                'title' => $task->title,
                'description' => $task->description,
                'status' => $task->status->value,
                'priority' => $task->priority->value,
                'due_date' => $task->due_date?->toDateString(),
                'completed_at' => $task->completed_at?->toIso8601String(),
                'client_updated_at' => $task->client_updated_at->toIso8601String(),
                'deleted_at' => $task->deleted_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }
}
