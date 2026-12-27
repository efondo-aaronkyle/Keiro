<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\ValueObjects\InternshipGoal;
use App\Domain\ValueObjects\WorkDuration;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $user_id
 * @property string $company_name
 * @property string $supervisor_name
 * @property string $role_title
 * @property int $required_minutes
 * @property int $default_break_minutes
 * @property string $timezone
 * @property CarbonImmutable|null $start_date
 * @property list<array{date: string, type: string, label: string}>|null $excluded_dates
 * @property CarbonImmutable $client_updated_at
 */
final class InternshipProfile extends Model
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
        'company_name',
        'supervisor_name',
        'role_title',
        'required_minutes',
        'default_break_minutes',
        'timezone',
        'start_date',
        'excluded_dates',
        'client_updated_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'required_minutes' => 'integer',
            'default_break_minutes' => 'integer',
            'start_date' => 'immutable_date',
            'excluded_dates' => 'array',
            'client_updated_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function toGoal(WorkDuration $completed): InternshipGoal
    {
        return new InternshipGoal(
            completed: $completed,
            required: WorkDuration::fromMinutes($this->required_minutes),
        );
    }
}
