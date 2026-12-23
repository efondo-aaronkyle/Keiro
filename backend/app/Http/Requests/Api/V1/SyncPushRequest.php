<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use App\Domain\DTOs\SyncMutationData;
use App\Domain\Enums\SyncEntityType;
use App\Domain\Enums\SyncOperation;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class SyncPushRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'mutations' => ['required', 'array', 'min:1', 'max:100'],
            'mutations.*.mutation_id' => ['required', 'uuid'],
            'mutations.*.entity_type' => ['required', 'string', Rule::enum(SyncEntityType::class)],
            'mutations.*.entity_id' => ['required', 'uuid'],
            'mutations.*.operation' => ['required', 'string', Rule::enum(SyncOperation::class)],
            'mutations.*.payload' => ['present', 'array'],
            'mutations.*.client_updated_at' => ['required', 'date'],
        ];
    }

    /**
     * @return list<SyncMutationData>
     */
    public function toMutationDtos(): array
    {
        /** @var list<array{
         *     mutation_id: string,
         *     entity_type: string,
         *     entity_id: string,
         *     operation: string,
         *     payload: array<string, mixed>,
         *     client_updated_at: string
         * }> $rawMutations
         */
        $rawMutations = $this->validated('mutations');

        return array_map(
            static fn (array $item): SyncMutationData => new SyncMutationData(
                mutationId: $item['mutation_id'],
                entityType: SyncEntityType::from($item['entity_type']),
                entityId: $item['entity_id'],
                operation: SyncOperation::from($item['operation']),
                payload: $item['payload'],
                clientUpdatedAt: CarbonImmutable::parse($item['client_updated_at'])->utc(),
            ),
            $rawMutations,
        );
    }
}
