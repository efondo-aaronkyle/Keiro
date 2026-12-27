<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Services\InternshipProfileService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\UpdateInternshipProfileRequest;
use App\Http\Resources\Api\V1\InternshipProfileResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class InternshipProfileController extends Controller
{
    public function __construct(
        private readonly InternshipProfileService $profileService,
    ) {}

    public function show(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $profile = $this->profileService->getOrCreateForUser($user);

        Gate::forUser($user)->authorize('view', $profile);

        return response()->json([
            'ok' => true,
            'data' => new InternshipProfileResource($profile),
        ]);
    }

    public function update(UpdateInternshipProfileRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $profile = $this->profileService->getOrCreateForUser($user);

        Gate::forUser($user)->authorize('update', $profile);

        /** @var array{
         *     company_name?: string,
         *     supervisor_name?: string,
         *     role_title?: string,
         *     required_minutes?: int,
         *     default_break_minutes?: int,
         *     timezone?: string,
         *     start_date?: string|null,
         *     excluded_dates?: list<array{date: string, type: string, label: string|null}>
         * } $validated
         */
        $validated = $request->validated();
        $updated = $this->profileService->update($profile, $validated);

        return response()->json([
            'ok' => true,
            'data' => new InternshipProfileResource($updated),
        ]);
    }
}
