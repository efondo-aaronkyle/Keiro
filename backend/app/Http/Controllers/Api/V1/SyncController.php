<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Services\SyncEngineService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\SyncPullRequest;
use App\Http\Requests\Api\V1\SyncPushRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;

final class SyncController extends Controller
{
    public function __construct(
        private readonly SyncEngineService $syncEngine,
    ) {}

    public function push(SyncPushRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $result = $this->syncEngine->pushBatch($user, $request->toMutationDtos());

        return response()->json([
            'ok' => true,
            'data' => $result,
        ]);
    }

    public function pull(SyncPullRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $result = $this->syncEngine->pullChanges($user, $request->sinceCursor());

        return response()->json([
            'ok' => true,
            'data' => $result,
        ]);
    }
}
