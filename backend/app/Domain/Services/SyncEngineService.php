<?php

declare(strict_types=1);

namespace App\Domain\Services;

use App\Domain\DTOs\SyncMutationData;
use App\Domain\DTOs\SyncMutationOutcome;
use App\Domain\Sync\SyncHandlerRegistry;
use App\Models\SyncMutationLog;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final readonly class SyncEngineService
{
    public function __construct(
        private SyncHandlerRegistry $registry,
    ) {}

    /**
     * Applies a batch of client-queued mutations atomically with idempotency tracking.
     *
     * @param  list<SyncMutationData>  $mutations
     * @return array{outcomes: list<array{mutation_id: string, entity_id: string, status: string, reason: string|null}>, server_time: string}
     */
    public function pushBatch(User $user, array $mutations): array
    {
        /** @var list<SyncMutationOutcome> $outcomes */
        $outcomes = DB::transaction(function () use ($user, $mutations): array {
            $results = [];

            foreach ($mutations as $mutation) {
                $alreadyProcessed = SyncMutationLog::query()
                    ->where('user_id', $user->id)
                    ->where('mutation_id', $mutation->mutationId)
                    ->exists();

                if ($alreadyProcessed) {
                    $results[] = new SyncMutationOutcome(
                        mutationId: $mutation->mutationId,
                        entityId: $mutation->entityId,
                        status: 'skipped_duplicate',
                        reason: 'Mutation was already processed.',
                    );

                    continue;
                }

                $handler = $this->registry->for($mutation->entityType);
                $outcome = $handler->apply($user, $mutation);

                if ($outcome->status === 'applied') {
                    SyncMutationLog::query()->create([
                        'user_id' => $user->id,
                        'mutation_id' => $mutation->mutationId,
                        'entity_type' => $mutation->entityType,
                        'entity_id' => $mutation->entityId,
                        'operation' => $mutation->operation,
                        'processed_at' => now()->utc(),
                    ]);
                }

                $results[] = $outcome;
            }

            return $results;
        });

        return [
            'outcomes' => array_map(
                static fn (SyncMutationOutcome $outcome): array => $outcome->toArray(),
                $outcomes,
            ),
            'server_time' => now()->utc()->toIso8601String(),
        ];
    }

    /**
     * Returns incremental changes across all registered syncable entity types.
     *
     * @return array{changes: array<string, list<array<string, mixed>>>, server_time: string}
     */
    public function pullChanges(User $user, ?CarbonImmutable $since): array
    {
        $changes = [];

        foreach ($this->registry->all() as $handler) {
            $changes[$handler->entityType()->value] = $handler->pullSince($user, $since);
        }

        return [
            'changes' => $changes,
            'server_time' => now()->utc()->toIso8601String(),
        ];
    }
}
