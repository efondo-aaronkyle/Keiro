<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Relations\MorphToMany;

/**
 * @property CarbonImmutable $entry_date
 * @property string $yesterday
 * @property string $today
 * @property string $blockers
 */
final class StandupEntry extends BaseSyncableModel
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'id',
        'user_id',
        'entry_date',
        'yesterday',
        'today',
        'blockers',
        'client_updated_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'entry_date' => 'immutable_date',
            'client_updated_at' => 'immutable_datetime',
            'deleted_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return MorphToMany<Tag, $this>
     */
    public function tags(): MorphToMany
    {
        return $this->morphToMany(Tag::class, 'taggable');
    }
}
