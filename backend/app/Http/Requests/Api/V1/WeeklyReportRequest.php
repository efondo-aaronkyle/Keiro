<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;

final class WeeklyReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
            'week_label' => ['nullable', 'string', 'max:120'],
            'executive_summary' => ['nullable', 'string', 'max:4000'],
            'key_accomplishments' => ['nullable', 'array', 'max:30'],
            'key_accomplishments.*' => ['string', 'max:500'],
            'challenges' => ['nullable', 'string', 'max:2000'],
            'next_week_plan' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function fromDate(): CarbonImmutable
    {
        /** @var string $from */
        $from = $this->validated('from');

        return CarbonImmutable::createFromFormat('Y-m-d', $from, 'UTC')?->startOfDay()
            ?? CarbonImmutable::now('UTC')->startOfWeek();
    }

    public function toDate(): CarbonImmutable
    {
        /** @var string $to */
        $to = $this->validated('to');

        return CarbonImmutable::createFromFormat('Y-m-d', $to, 'UTC')?->endOfDay()
            ?? CarbonImmutable::now('UTC')->endOfWeek();
    }

    /**
     * @return array{
     *   week_label: ?string,
     *   executive_summary: ?string,
     *   key_accomplishments: ?list<string>,
     *   challenges: ?string,
     *   next_week_plan: ?string
     * }
     */
    public function reportOverrides(): array
    {
        /** @var array<string, mixed> $validated */
        $validated = $this->validated();

        $accomplishments = null;
        if (isset($validated['key_accomplishments']) && is_array($validated['key_accomplishments'])) {
            $accomplishments = array_values(array_filter(
                array_map(
                    static fn (mixed $item): string => is_string($item) ? trim($item) : '',
                    $validated['key_accomplishments'],
                ),
                static fn (string $item): bool => $item !== '',
            ));
        }

        return [
            'week_label' => is_string($validated['week_label'] ?? null) ? trim($validated['week_label']) : null,
            'executive_summary' => is_string($validated['executive_summary'] ?? null) ? trim($validated['executive_summary']) : null,
            'key_accomplishments' => $accomplishments,
            'challenges' => is_string($validated['challenges'] ?? null) ? trim($validated['challenges']) : null,
            'next_week_plan' => is_string($validated['next_week_plan'] ?? null) ? trim($validated['next_week_plan']) : null,
        ];
    }
}
