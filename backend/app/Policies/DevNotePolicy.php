<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\DevNote;
use App\Models\User;

final class DevNotePolicy
{
    public function view(User $user, DevNote $devNote): bool
    {
        return $devNote->user_id === $user->id;
    }

    public function update(User $user, DevNote $devNote): bool
    {
        return $devNote->user_id === $user->id;
    }

    public function delete(User $user, DevNote $devNote): bool
    {
        return $devNote->user_id === $user->id;
    }
}
