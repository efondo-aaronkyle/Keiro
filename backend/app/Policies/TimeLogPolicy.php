<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\TimeLog;
use App\Models\User;

final class TimeLogPolicy
{
    public function view(User $user, TimeLog $timeLog): bool
    {
        return $timeLog->user_id === $user->id;
    }

    public function update(User $user, TimeLog $timeLog): bool
    {
        return $timeLog->user_id === $user->id;
    }

    public function delete(User $user, TimeLog $timeLog): bool
    {
        return $timeLog->user_id === $user->id;
    }
}
