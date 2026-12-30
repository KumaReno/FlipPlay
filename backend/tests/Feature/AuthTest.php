<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Route::get('/testing/creator-only', fn () => response()->json(['ok' => true]))
            ->middleware(['auth:api', 'role:creator']);
    }

    public function test_user_can_register_and_receive_a_jwt(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Alex Example',
            'email' => 'alex@example.test',
            'password' => 'StrongPassword123',
            'password_confirmation' => 'StrongPassword123',
            'role' => User::ROLE_CREATOR,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('user.email', 'alex@example.test')
            ->assertJsonPath('user.role', User::ROLE_USER)
            ->assertJsonPath('token_type', 'Bearer')
            ->assertJsonPath('expires_in', 3600)
            ->assertJsonMissingPath('user.password');

        $this->assertDatabaseHas('users', [
            'email' => 'alex@example.test',
            'role' => User::ROLE_USER,
        ]);
    }

    public function test_user_can_login_and_retrieve_their_profile(): void
    {
        $user = User::factory()->create([
            'email' => 'alex@example.test',
            'password' => 'StrongPassword123',
        ]);

        $login = $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'StrongPassword123',
        ]);

        $login->assertOk()->assertJsonPath('user.email', $user->email);
        $token = $login->json('access_token');

        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonMissingPath('user.password');
    }

    public function test_invalid_credentials_are_rejected(): void
    {
        User::factory()->create([
            'email' => 'alex@example.test',
            'password' => 'StrongPassword123',
        ]);

        $this->postJson('/api/auth/login', [
            'email' => 'alex@example.test',
            'password' => 'incorrect-password',
        ])->assertUnauthorized();
    }

    public function test_logout_invalidates_the_bearer_token(): void
    {
        $user = User::factory()->create();
        $login = $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);
        $token = $login->json('access_token');

        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertOk();

        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertUnauthorized();
    }

    public function test_profile_requires_a_valid_bearer_token(): void
    {
        $this->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_registration_rejects_duplicate_emails_and_unconfirmed_passwords(): void
    {
        User::factory()->create([
            'email' => 'alex@example.test',
        ]);

        $this->postJson('/api/auth/register', [
            'name' => 'Alex Example',
            'email' => 'alex@example.test',
            'password' => 'StrongPassword123',
            'password_confirmation' => 'DifferentPassword123',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_user_role_cannot_access_creator_only_routes(): void
    {
        $user = User::factory()->create([
            'role' => User::ROLE_USER,
        ]);
        $token = auth('api')->login($user);

        $this->withToken($token)
            ->getJson('/testing/creator-only')
            ->assertForbidden();
    }

    public function test_creator_role_can_access_creator_only_routes(): void
    {
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $token = auth('api')->login($creator);

        $this->withToken($token)
            ->getJson('/testing/creator-only')
            ->assertOk()
            ->assertJsonPath('ok', true);
    }
}
