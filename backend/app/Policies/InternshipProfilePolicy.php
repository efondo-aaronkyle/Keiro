<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\InternshipProfile;
use App\Models\User;

final class InternshipProfilePolicy
{
    public function view(User $user, InternshipProfile $profile): bool
    {
        return $profile->user_id === $user->id;
    }

    public function update(User $user, InternshipProfile $profile): bool
    {
        return $profile->user_id === $user->id;
    }
}
