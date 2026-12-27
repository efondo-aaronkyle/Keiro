<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\InternshipProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin InternshipProfile
 */
final class InternshipProfileResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'company_name' => $this->company_name,
            'supervisor_name' => $this->supervisor_name,
            'role_title' => $this->role_title,
            'required_minutes' => $this->required_minutes,
            'default_break_minutes' => $this->default_break_minutes,
            'timezone' => $this->timezone,
            'start_date' => $this->start_date?->toDateString(),
            'excluded_dates' => $this->excluded_dates ?? [],
            'client_updated_at' => $this->client_updated_at->toIso8601String(),
        ];
    }
}
