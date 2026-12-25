<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\Enums\TaskPriority;
use App\Domain\Enums\TaskStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Relations\MorphToMany;

/**
 * @property string $title
 * @property string $description
 * @property TaskStatus $status
 * @property TaskPriority $priority
 * @property ?CarbonImmutable $due_date
 * @property ?CarbonImmutable $completed_at
 */
final class Task extends BaseSyncableModel
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'id',
        'user_id',
        'title',
        'description',
        'status',
        'priority',
        'due_date',
        'completed_at',
        'client_updated_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => TaskStatus::class,
            'priority' => TaskPriority::class,
            'due_date' => 'immutable_date',
            'completed_at' => 'immutable_datetime',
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
