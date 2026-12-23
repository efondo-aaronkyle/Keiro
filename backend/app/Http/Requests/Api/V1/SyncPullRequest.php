<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;

final class SyncPullRequest extends FormRequest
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
            'since' => ['sometimes', 'nullable', 'date'],
        ];
    }

    public function sinceCursor(): ?CarbonImmutable
    {
        $since = $this->validated('since');

        if (! is_string($since) || $since === '') {
            return null;
        }

        return CarbonImmutable::parse($since)->utc();
    }
}
