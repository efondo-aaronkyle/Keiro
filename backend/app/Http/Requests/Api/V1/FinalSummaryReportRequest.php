<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

final class FinalSummaryReportRequest extends FormRequest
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
            'start_date' => ['nullable', 'date_format:Y-m-d'],
            'end_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'overview' => ['nullable', 'string', 'max:4000'],
            'resume_bullets' => ['nullable', 'array', 'max:25'],
            'resume_bullets.*' => ['string', 'max:400'],
            'skills' => ['nullable', 'array', 'max:35'],
            'skills.*' => ['string', 'max:80'],
            'notable_learnings' => ['nullable', 'string', 'max:3000'],
        ];
    }

    /**
     * @return array{
     *   start_date: ?string,
     *   end_date: ?string,
     *   overview: ?string,
     *   resume_bullets: ?list<string>,
     *   skills: ?list<string>,
     *   notable_learnings: ?string
     * }
     */
    public function summaryOverrides(): array
    {
        /** @var array<string, mixed> $validated */
        $validated = $this->validated();

        return [
            'start_date' => is_string($validated['start_date'] ?? null) ? trim($validated['start_date']) : null,
            'end_date' => is_string($validated['end_date'] ?? null) ? trim($validated['end_date']) : null,
            'overview' => is_string($validated['overview'] ?? null) ? trim($validated['overview']) : null,
            'resume_bullets' => $this->sanitizeStringList($validated['resume_bullets'] ?? null),
            'skills' => $this->sanitizeStringList($validated['skills'] ?? null),
            'notable_learnings' => is_string($validated['notable_learnings'] ?? null)
                ? trim($validated['notable_learnings'])
                : null,
        ];
    }

    /**
     * @return ?list<string>
     */
    private function sanitizeStringList(mixed $raw): ?array
    {
        if (! is_array($raw)) {
            return null;
        }

        return array_values(array_filter(
            array_map(
                static fn (mixed $item): string => is_string($item) ? trim($item) : '',
                $raw,
            ),
            static fn (string $item): bool => $item !== '',
        ));
    }
}
