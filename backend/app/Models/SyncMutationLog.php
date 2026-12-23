<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\Enums\SyncEntityType;
use App\Domain\Enums\SyncOperation;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $user_id
 * @property string $mutation_id
 * @property SyncEntityType $entity_type
 * @property string $entity_id
 * @property SyncOperation $operation
 * @property CarbonImmutable $processed_at
 */
final class SyncMutationLog extends Model
{
    use HasUuids;

    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'id',
        'user_id',
        'mutation_id',
        'entity_type',
        'entity_id',
        'operation',
        'processed_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'entity_type' => SyncEntityType::class,
            'operation' => SyncOperation::class,
            'processed_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
