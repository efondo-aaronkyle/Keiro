<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\StandupEntry;
use App\Models\User;

final class StandupEntryPolicy
{
    public function view(User $user, StandupEntry $standupEntry): bool
    {
        return $standupEntry->user_id === $user->id;
    }

    public function update(User $user, StandupEntry $standupEntry): bool
    {
        return $standupEntry->user_id === $user->id;
    }

    public function delete(User $user, StandupEntry $standupEntry): bool
    {
        return $standupEntry->user_id === $user->id;
    }
}
