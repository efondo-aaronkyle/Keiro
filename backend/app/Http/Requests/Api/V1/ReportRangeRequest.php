<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;

final class ReportRangeRequest extends FormRequest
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
            'from' => ['sometimes', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'date_format:Y-m-d', 'after_or_equal:from'],
        ];
    }

    public function fromDate(): CarbonImmutable
    {
        $from = $this->validated('from');

        if (is_string($from) && $from !== '') {
            return CarbonImmutable::createFromFormat('Y-m-d', $from, 'UTC')?->startOfDay()
                ?? CarbonImmutable::now('UTC')->startOfMonth();
        }

        return CarbonImmutable::now('UTC')->startOfMonth();
    }

    public function toDate(): CarbonImmutable
    {
        $to = $this->validated('to');

        if (is_string($to) && $to !== '') {
            return CarbonImmutable::createFromFormat('Y-m-d', $to, 'UTC')?->endOfDay()
                ?? CarbonImmutable::now('UTC')->endOfDay();
        }

        return CarbonImmutable::now('UTC')->endOfDay();
    }
}
