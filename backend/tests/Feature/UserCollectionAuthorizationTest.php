<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserCollectionAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_collection_requires_a_bearer_token(): void
    {
        $user = User::factory()->create();

        $this->getJson(route('users.collection.index', $user))
            ->assertUnauthorized();
    }

    public function test_user_can_read_and_update_only_their_own_collection(): void
    {
        $user = User::factory()->create([
            'role' => User::ROLE_USER,
        ]);
        $otherUser = User::factory()->create();
        $media = Media::create([
            'title' => 'Example Anime',
            'type' => 'anime',
        ]);
        $token = auth('api')->login($user);

        $this->withToken($token)
            ->getJson(route('users.collection.index', $user))
            ->assertOk()
            ->assertJsonPath('data.id', $user->id);

        $this->getJson(route('users.collection.index', $otherUser))
            ->assertForbidden();

        $this->postJson(route('users.collection.store', [$user, $media]))
            ->assertCreated();

        $this->postJson(route('users.collection.store', [$otherUser, $media]))
            ->assertForbidden();

        $this->deleteJson(route('users.collection.destroy', [$user, $media]))
            ->assertOk();

        $this->deleteJson(route('users.collection.destroy', [$otherUser, $media]))
            ->assertForbidden();
    }

    public function test_creator_can_access_their_own_collection(): void
    {
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $token = auth('api')->login($creator);

        $this->withToken($token)
            ->getJson(route('users.collection.index', $creator))
            ->assertOk()
            ->assertJsonPath('data.id', $creator->id);
    }
}
