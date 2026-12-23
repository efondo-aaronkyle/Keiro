<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Services\AuthService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\LoginRequest;
use App\Http\Requests\Api\V1\RegisterRequest;
use App\Http\Resources\Api\V1\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class AuthController extends Controller
{
    public function __construct(
        private readonly AuthService $authService,
    ) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $result = $this->authService->register(
            name: (string) $request->string('name'),
            email: (string) $request->string('email'),
            password: (string) $request->string('password'),
            deviceName: (string) $request->string('device_name', 'keiro-web'),
        );

        return response()->json([
            'ok' => true,
            'data' => [
                'token' => $result->token,
                'user' => new UserResource($result->user),
            ],
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $result = $this->authService->login(
            email: (string) $request->string('email'),
            password: (string) $request->string('password'),
            deviceName: (string) $request->string('device_name', 'keiro-web'),
        );

        return response()->json([
            'ok' => true,
            'data' => [
                'token' => $result->token,
                'user' => new UserResource($result->user),
            ],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $user->load('internshipProfile');

        return response()->json([
            'ok' => true,
            'data' => [
                'user' => new UserResource($user),
            ],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $this->authService->logout($user);

        return response()->json([
            'ok' => true,
            'data' => [
                'logged_out' => true,
            ],
        ]);
    }
}
