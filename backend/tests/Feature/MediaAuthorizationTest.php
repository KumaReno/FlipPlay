<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MediaAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_media_reads_are_public(): void
    {
        $media = $this->createMedia();

        $this->getJson('/api/media')
            ->assertOk()
            ->assertJsonPath('data.0.id', $media->id);

        $this->getJson("/api/media/{$media->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $media->id);
    }

    public function test_media_writes_require_a_creator_token(): void
    {
        $media = $this->createMedia();

        $this->postJson('/api/media', [
            'title' => 'New Media',
            'type' => 'anime',
        ])->assertUnauthorized();

        $this->putJson("/api/media/{$media->id}", [
            'title' => 'Updated Media',
        ])->assertUnauthorized();

        $this->deleteJson("/api/media/{$media->id}")
            ->assertUnauthorized();

        $user = User::factory()->create([
            'role' => User::ROLE_USER,
        ]);
        $token = auth('api')->login($user);

        $this->withToken($token)
            ->postJson('/api/creator/media', [
                'title' => 'User Media',
                'type' => 'anime',
            ])
            ->assertForbidden();
    }

    public function test_creator_studio_lists_and_shows_only_owned_media(): void
    {
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $otherCreator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $ownMedia = $this->createMedia($creator);
        $otherMedia = $this->createMedia($otherCreator);
        $token = auth('api')->login($creator);

        $this->withToken($token)
            ->getJson('/api/creator/media')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $ownMedia->id);

        $this->getJson("/api/creator/media/{$ownMedia->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $ownMedia->id);

        $this->getJson("/api/creator/media/{$otherMedia->id}")
            ->assertForbidden();
    }

    public function test_creator_can_create_and_manage_only_owned_media(): void
    {
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $otherCreator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $token = auth('api')->login($creator);
        $otherMedia = $this->createMedia($otherCreator);

        $created = $this->withToken($token)
            ->postJson('/api/creator/media', [
                'title' => 'Creator Media',
                'type' => 'anime',
                'creator_id' => $otherCreator->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.creator_id', $creator->id);

        $mediaId = $created->json('data.id');
        $this->assertDatabaseHas('media', [
            'id' => $mediaId,
            'creator_id' => $creator->id,
        ]);

        $this->putJson("/api/creator/media/{$mediaId}", [
            'title' => 'Updated Creator Media',
        ])->assertOk()
            ->assertJsonPath('data.title', 'Updated Creator Media');

        $this->putJson("/api/creator/media/{$otherMedia->id}", [
            'title' => 'Unauthorized Update',
        ])->assertForbidden();

        $this->deleteJson("/api/creator/media/{$otherMedia->id}")
            ->assertForbidden();

        $this->deleteJson("/api/creator/media/{$mediaId}")
            ->assertNoContent();

        $this->assertDatabaseHas('media', [
            'id' => $otherMedia->id,
            'title' => $otherMedia->title,
        ]);
    }

    public function test_creator_cannot_update_legacy_media_without_an_owner(): void
    {
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $media = $this->createMedia();

        $this->withToken(auth('api')->login($creator))
            ->putJson("/api/media/{$media->id}", [
                'title' => 'Updated Legacy Media',
            ])
            ->assertForbidden();
    }

    private function createMedia(?User $creator = null): Media
    {
        $media = new Media([
            'title' => 'Example Media '.uniqid(),
            'type' => 'anime',
        ]);
        $media->creator_id = $creator?->id;
        $media->save();

        return $media;
    }
}
