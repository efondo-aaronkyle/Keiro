<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateInternshipProfileRequest extends FormRequest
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
            'company_name' => ['sometimes', 'string', 'max:160'],
            'supervisor_name' => ['sometimes', 'string', 'max:120'],
            'role_title' => ['sometimes', 'string', 'max:120'],
            'required_minutes' => ['sometimes', 'integer', 'min:60', 'max:600000'],
            'default_break_minutes' => ['sometimes', 'integer', 'min:0', 'max:480'],
            'timezone' => ['sometimes', 'string', 'timezone:all'],
            'start_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'excluded_dates' => ['sometimes', 'array', 'max:366'],
            'excluded_dates.*.date' => ['required', 'date_format:Y-m-d'],
            'excluded_dates.*.type' => ['required', 'string', 'in:holiday,school,leave'],
            'excluded_dates.*.label' => ['present', 'nullable', 'string', 'max:80'],
        ];
    }
}
