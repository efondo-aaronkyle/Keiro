<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphToMany;

/**
 * @property string $id
 * @property string $user_id
 * @property string $name
 * @property string $slug
 */
final class Tag extends Model
{
    use HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'id',
        'user_id',
        'name',
        'slug',
    ];

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return MorphToMany<TimeLog, $this>
     */
    public function timeLogs(): MorphToMany
    {
        return $this->morphedByMany(TimeLog::class, 'taggable');
    }

    /**
     * @return MorphToMany<StandupEntry, $this>
     */
    public function standupEntries(): MorphToMany
    {
        return $this->morphedByMany(StandupEntry::class, 'taggable');
    }

    /**
     * @return MorphToMany<DevNote, $this>
     */
    public function devNotes(): MorphToMany
    {
        return $this->morphedByMany(DevNote::class, 'taggable');
    }
}
