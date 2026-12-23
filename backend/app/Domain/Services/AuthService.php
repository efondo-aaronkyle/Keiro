<?php

declare(strict_types=1);

namespace App\Domain\Services;

use App\Domain\DTOs\AuthResultData;
use App\Domain\Exceptions\InvalidCredentialsException;
use App\Models\InternshipProfile;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

final readonly class AuthService
{
    public function register(
        string $name,
        string $email,
        string $password,
        string $deviceName = 'keiro-web',
    ): AuthResultData {
        $normalizedEmail = strtolower(trim($email));

        /** @var User $user */
        $user = DB::transaction(static function () use ($name, $normalizedEmail, $password): User {
            $now = now()->utc();

            $createdUser = User::query()->create([
                'name' => trim($name),
                'email' => $normalizedEmail,
                'password' => Hash::make($password),
            ]);

            InternshipProfile::query()->create([
                'user_id' => $createdUser->id,
                'company_name' => '',
                'supervisor_name' => '',
                'role_title' => 'Software Developer Intern',
                'required_minutes' => 30000,
                'default_break_minutes' => 60,
                'timezone' => 'Asia/Manila',
                'start_date' => $now->toDateString(),
                'client_updated_at' => $now,
            ]);

            return $createdUser->load('internshipProfile');
        });

        $token = $user->createToken($deviceName)->plainTextToken;

        return new AuthResultData(user: $user, token: $token);
    }

    public function login(
        string $email,
        string $password,
        string $deviceName = 'keiro-web',
    ): AuthResultData {
        $normalizedEmail = strtolower(trim($email));

        $user = User::query()
            ->with('internshipProfile')
            ->where('email', $normalizedEmail)
            ->first();

        if ($user === null || ! Hash::check($password, $user->password)) {
            throw new InvalidCredentialsException;
        }

        $token = $user->createToken($deviceName)->plainTextToken;

        return new AuthResultData(user: $user, token: $token);
    }

    public function logout(User $user): void
    {
        $token = $user->currentAccessToken();
        $token->delete();
    }
}
