<?php

declare(strict_types=1);

namespace App\Domain\Sync\Handlers;

use App\Domain\Contracts\SyncConflictResolverInterface;
use App\Domain\Contracts\SyncEntityHandlerInterface;
use App\Domain\DTOs\SyncMutationData;
use App\Domain\DTOs\SyncMutationOutcome;
use App\Domain\Enums\SyncEntityType;
use App\Domain\Enums\SyncOperation;
use App\Domain\Services\InternshipProfileService;
use App\Models\InternshipProfile;
use App\Models\User;
use Carbon\CarbonImmutable;

final readonly class InternshipProfileSyncHandler implements SyncEntityHandlerInterface
{
    public function __construct(
        private SyncConflictResolverInterface $conflictResolver,
    ) {}

    public function entityType(): SyncEntityType
    {
        return SyncEntityType::InternshipProfile;
    }

    public function apply(User $user, SyncMutationData $mutation): SyncMutationOutcome
    {
        if ($mutation->operation === SyncOperation::Delete) {
            return new SyncMutationOutcome(
                mutationId: $mutation->mutationId,
                entityId: $mutation->entityId,
                status: 'rejected_forbidden',
                reason: 'Internship profile cannot be deleted via sync.',
            );
        }

        $existing = InternshipProfile::query()->where('user_id', $user->id)->first();

        if ($existing !== null && ! $this->conflictResolver->shouldApply($mutation->clientUpdatedAt, $existing->client_updated_at)) {
            return new SyncMutationOutcome(
                mutationId: $mutation->mutationId,
                entityId: $existing->id,
                status: 'skipped_conflict',
                reason: 'Server has a newer client_updated_at timestamp.',
            );
        }

        $payload = $mutation->payload;
        $record = $existing ?? new InternshipProfile(['id' => $mutation->entityId, 'user_id' => $user->id]);

        $record->fill([
            'company_name' => (string) ($payload['company_name'] ?? $record->company_name ?? ''),
            'supervisor_name' => (string) ($payload['supervisor_name'] ?? $record->supervisor_name ?? ''),
            'role_title' => (string) ($payload['role_title'] ?? $record->role_title ?? 'Software Developer Intern'),
            'required_minutes' => max(60, (int) ($payload['required_minutes'] ?? $record->required_minutes ?? 30000)),
            'default_break_minutes' => max(0, (int) ($payload['default_break_minutes'] ?? $record->default_break_minutes ?? 60)),
            'timezone' => (string) ($payload['timezone'] ?? $record->timezone ?? 'Asia/Manila'),
            'start_date' => isset($payload['start_date'])
                ? (string) $payload['start_date']
                : $record->start_date?->toDateString(),
            'excluded_dates' => isset($payload['excluded_dates']) && is_array($payload['excluded_dates'])
                ? InternshipProfileService::normalizeExcludedDates($payload['excluded_dates'])
                : ($record->excluded_dates ?? []),
            'client_updated_at' => $mutation->clientUpdatedAt,
        ]);
        $record->user_id = $user->id;
        $record->save();

        return new SyncMutationOutcome($mutation->mutationId, $record->id, 'applied');
    }

    public function pullSince(User $user, ?CarbonImmutable $since): array
    {
        $query = InternshipProfile::query()->where('user_id', $user->id);

        if ($since !== null) {
            $query->where('updated_at', '>', $since);
        }

        return $query
            ->get()
            ->map(static fn (InternshipProfile $profile): array => [
                'id' => $profile->id,
                'company_name' => $profile->company_name,
                'supervisor_name' => $profile->supervisor_name,
                'role_title' => $profile->role_title,
                'required_minutes' => $profile->required_minutes,
                'default_break_minutes' => $profile->default_break_minutes,
                'timezone' => $profile->timezone,
                'start_date' => $profile->start_date?->toDateString(),
                'excluded_dates' => $profile->excluded_dates ?? [],
                'client_updated_at' => $profile->client_updated_at->toIso8601String(),
            ])
            ->values()
            ->all();
    }
}
