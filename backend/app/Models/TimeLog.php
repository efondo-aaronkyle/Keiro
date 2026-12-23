<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\Enums\ShiftType;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Relations\MorphToMany;

/**
 * @property CarbonImmutable $work_date
 * @property CarbonImmutable $clock_in_at
 * @property CarbonImmutable|null $clock_out_at
 * @property int $break_minutes
 * @property int $duration_minutes
 * @property ShiftType $shift_type
 * @property string $summary_note
 */
final class TimeLog extends BaseSyncableModel
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'id',
        'user_id',
        'work_date',
        'clock_in_at',
        'clock_out_at',
        'break_minutes',
        'duration_minutes',
        'shift_type',
        'summary_note',
        'client_updated_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'work_date' => 'immutable_date',
            'clock_in_at' => 'immutable_datetime',
            'clock_out_at' => 'immutable_datetime',
            'break_minutes' => 'integer',
            'duration_minutes' => 'integer',
            'shift_type' => ShiftType::class,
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
