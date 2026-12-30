<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MediaUploadTest extends TestCase
{
    use RefreshDatabase;

    public function test_creator_can_upload_a_public_cover_file(): void
    {
        Storage::fake('public');
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $token = auth('api')->login($creator);

        $response = $this->withToken($token)->post('/api/creator/media', [
            'title' => 'Uploaded Cover Media',
            'type' => 'anime',
            'cover' => UploadedFile::fake()->image('cover.png'),
        ], ['Accept' => 'application/json']);

        $response->assertCreated();
        $response->assertJsonPath('data.creator_id', $creator->id);
        $coverPath = Media::where('title', 'Uploaded Cover Media')->value('cover_path');

        $this->assertIsString($coverPath);
        $this->assertStringStartsWith('media/covers/', $coverPath);
        Storage::disk('public')->assertExists($coverPath);
        $this->assertStringContainsString(
            Storage::disk('public')->url($coverPath),
            $response->json('data.cover_url'),
        );
    }

    public function test_creator_can_replace_or_clear_an_uploaded_cover(): void
    {
        Storage::fake('public');
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $token = auth('api')->login($creator);

        $created = $this->withToken($token)->post('/api/creator/media', [
            'title' => 'Replaceable Cover Media',
            'type' => 'anime',
            'cover' => UploadedFile::fake()->image('first.png'),
        ], ['Accept' => 'application/json'])->assertCreated();
        $mediaId = $created->json('data.id');
        $firstPath = Media::findOrFail($mediaId)->cover_path;

        $replaced = $this->post("/api/creator/media/{$mediaId}", [
            '_method' => 'PATCH',
            'cover' => UploadedFile::fake()->image('second.png'),
        ], ['Accept' => 'application/json'])->assertOk();
        $secondPath = Media::findOrFail($mediaId)->cover_path;

        $this->assertNotSame($firstPath, $secondPath);
        Storage::disk('public')->assertMissing($firstPath);
        Storage::disk('public')->assertExists($secondPath);

        $this->post("/api/creator/media/{$mediaId}", [
            '_method' => 'PATCH',
            'cover_url' => 'https://example.test/cover.jpg',
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.cover_url', 'https://example.test/cover.jpg');

        $this->assertNull(Media::findOrFail($mediaId)->cover_path);
        Storage::disk('public')->assertMissing($secondPath);
    }

    public function test_creator_upload_validation_rejects_unsupported_and_oversized_files(): void
    {
        Storage::fake('public');
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $token = auth('api')->login($creator);

        $this->withToken($token)->post('/api/creator/media', [
            'title' => 'Unsupported Cover',
            'type' => 'anime',
            'cover' => UploadedFile::fake()->create('cover.txt', 10, 'text/plain'),
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('cover');

        $this->post('/api/creator/media', [
            'title' => 'Oversized Cover',
            'type' => 'anime',
            'cover' => UploadedFile::fake()->image('large.png')->size(2049),
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('cover');

        $this->post('/api/creator/media', [
            'title' => 'Conflicting Cover Inputs',
            'type' => 'anime',
            'cover' => UploadedFile::fake()->image('cover.png'),
            'cover_url' => 'https://example.test/cover.jpg',
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('cover_url');
    }

    public function test_deleting_media_removes_its_uploaded_cover(): void
    {
        Storage::fake('public');
        $creator = User::factory()->create([
            'role' => User::ROLE_CREATOR,
        ]);
        $token = auth('api')->login($creator);

        $created = $this->withToken($token)->post('/api/creator/media', [
            'title' => 'Deletable Cover Media',
            'type' => 'anime',
            'cover' => UploadedFile::fake()->image('cover.png'),
        ], ['Accept' => 'application/json'])->assertCreated();
        $mediaId = $created->json('data.id');
        $coverPath = Media::findOrFail($mediaId)->cover_path;

        $this->deleteJson("/api/creator/media/{$mediaId}")
            ->assertNoContent();

        Storage::disk('public')->assertMissing($coverPath);
    }
}
