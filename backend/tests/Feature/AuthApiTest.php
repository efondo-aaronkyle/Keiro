<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_fetch_me_and_logout(): void
    {
        $registerResponse = $this->postJson('/api/v1/auth/register', [
            'name' => 'Aaron Intern',
            'email' => 'aaron@keiro.local',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
            'device_name' => 'iphone-safari',
        ]);

        $registerResponse
            ->assertCreated()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.user.email', 'aaron@keiro.local')
            ->assertJsonPath('data.user.internship_profile.required_minutes', 30000)
            ->assertJsonMissingPath('data.user.password');

        /** @var string $token */
        $token = $registerResponse->json('data.token');
        $this->assertNotEmpty($token);

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.user.email', 'aaron@keiro.local');

        $this->withToken($token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('data.logged_out', true);

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_login_succeeds_with_valid_credentials_and_rejects_invalid_credentials(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Aaron Intern',
            'email' => 'login@keiro.local',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
        ])->assertCreated();

        $this->postJson('/api/v1/auth/login', [
            'email' => 'login@keiro.local',
            'password' => 'WrongPassword!',
        ])
            ->assertUnauthorized()
            ->assertJsonPath('ok', false)
            ->assertJsonPath('error.code', 'INVALID_CREDENTIALS');

        $this->postJson('/api/v1/auth/login', [
            'email' => 'login@keiro.local',
            'password' => 'StrongPass123!',
        ])
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonStructure(['data' => ['token', 'user']]);
    }

    public function test_unauthenticated_requests_receive_standardized_error_envelope(): void
    {
        $this->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('ok', false)
            ->assertJsonPath('error.code', 'UNAUTHENTICATED');
    }

    public function test_register_validation_error_returns_field_errors(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'A',
            'email' => 'not-an-email',
            'password' => 'short',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('ok', false)
            ->assertJsonPath('error.code', 'VALIDATION_ERROR')
            ->assertJsonStructure(['error' => ['fieldErrors' => ['name', 'email', 'password']]]);
    }
}
