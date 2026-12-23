<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Shared foundation for all offline-syncable user-owned domain records.
 *
 * @property string $id
 * @property string $user_id
 * @property CarbonImmutable $client_updated_at
 * @property CarbonImmutable|null $deleted_at
 * @property CarbonImmutable $created_at
 * @property CarbonImmutable $updated_at
 */
abstract class BaseSyncableModel extends Model
{
    use HasUuids, SoftDeletes;

    public $incrementing = false;

    protected $keyType = 'string';

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @param  Builder<static>  $query
     * @return Builder<static>
     */
    public function scopeOwnedBy(Builder $query, User $user): Builder
    {
        return $query->where('user_id', $user->id);
    }

    /**
     * Includes soft-deleted tombstones so deletions propagate cleanly during delta sync.
     *
     * @param  Builder<static>  $query
     * @return Builder<static>
     */
    public function scopeUpdatedSince(Builder $query, CarbonInterface $since): Builder
    {
        return $query->withTrashed()->where('updated_at', '>', $since);
    }
}
