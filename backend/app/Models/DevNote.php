<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\Enums\NoteCategory;
use Illuminate\Database\Eloquent\Relations\MorphToMany;

/**
 * @property string $title
 * @property NoteCategory $category
 * @property string $content_markdown
 * @property bool $is_pinned
 */
final class DevNote extends BaseSyncableModel
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'id',
        'user_id',
        'title',
        'category',
        'content_markdown',
        'is_pinned',
        'client_updated_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'category' => NoteCategory::class,
            'is_pinned' => 'boolean',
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
