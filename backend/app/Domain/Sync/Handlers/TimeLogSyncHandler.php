<?php

declare(strict_types=1);

namespace App\Domain\Sync\Handlers;

use App\Domain\Contracts\SyncConflictResolverInterface;
use App\Domain\Contracts\SyncEntityHandlerInterface;
use App\Domain\DTOs\SyncMutationData;
use App\Domain\DTOs\SyncMutationOutcome;
use App\Domain\Enums\ShiftType;
use App\Domain\Enums\SyncEntityType;
use App\Domain\Enums\SyncOperation;
use App\Models\TimeLog;
use App\Models\User;
use Carbon\CarbonImmutable;

final readonly class TimeLogSyncHandler implements SyncEntityHandlerInterface
{
    public function __construct(
        private SyncConflictResolverInterface $conflictResolver,
    ) {}

    public function entityType(): SyncEntityType
    {
        return SyncEntityType::TimeLog;
    }

    public function apply(User $user, SyncMutationData $mutation): SyncMutationOutcome
    {
        $existing = TimeLog::withTrashed()->find($mutation->entityId);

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
        $record = $existing ?? new TimeLog(['id' => $mutation->entityId, 'user_id' => $user->id]);

        if ($record->trashed()) {
            $record->restore();
        }

        $shiftTypeRaw = is_string($payload['shift_type'] ?? null) ? $payload['shift_type'] : ShiftType::Regular->value;
        $shiftType = ShiftType::tryFrom($shiftTypeRaw) ?? ShiftType::Regular;

        $record->fill([
            'work_date' => (string) ($payload['work_date'] ?? $mutation->clientUpdatedAt->toDateString()),
            'clock_in_at' => CarbonImmutable::parse((string) ($payload['clock_in_at'] ?? $mutation->clientUpdatedAt->toIso8601String()))->utc(),
            'clock_out_at' => isset($payload['clock_out_at'])
                ? CarbonImmutable::parse((string) $payload['clock_out_at'])->utc()
                : null,
            'break_minutes' => max(0, (int) ($payload['break_minutes'] ?? 0)),
            'duration_minutes' => max(0, (int) ($payload['duration_minutes'] ?? 0)),
            'shift_type' => $shiftType,
            'summary_note' => (string) ($payload['summary_note'] ?? ''),
            'client_updated_at' => $mutation->clientUpdatedAt,
        ]);
        $record->user_id = $user->id;
        $record->save();

        return new SyncMutationOutcome($mutation->mutationId, $mutation->entityId, 'applied');
    }

    public function pullSince(User $user, ?CarbonImmutable $since): array
    {
        $query = TimeLog::withTrashed()->where('user_id', $user->id);

        if ($since !== null) {
            $query->where('updated_at', '>', $since);
        }

        return $query
            ->orderBy('work_date', 'desc')
            ->get()
            ->map(static fn (TimeLog $log): array => [
                'id' => $log->id,
                'work_date' => $log->work_date->toDateString(),
                'clock_in_at' => $log->clock_in_at->toIso8601String(),
                'clock_out_at' => $log->clock_out_at?->toIso8601String(),
                'break_minutes' => $log->break_minutes,
                'duration_minutes' => $log->duration_minutes,
                'shift_type' => $log->shift_type->value,
                'summary_note' => $log->summary_note,
                'client_updated_at' => $log->client_updated_at->toIso8601String(),
                'deleted_at' => $log->deleted_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }
}
