<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreMediaRequest;
use App\Http\Requests\UpdateMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class MediaController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'search' => ['sometimes', 'string', 'max:100'],
        ]);

        $media = Media::query()
            ->when(
                $validated['search'] ?? null,
                fn ($query, $search) => $query->where('title', 'like', "%{$search}%"),
            )
            ->orderBy('id')
            ->get();

        return MediaResource::collection($media);
    }

    public function creatorIndex(Request $request): AnonymousResourceCollection
    {
        $media = Media::query()
            ->where('creator_id', $request->user()->getAuthIdentifier())
            ->orderBy('id')
            ->get();

        return MediaResource::collection($media);
    }

    public function store(StoreMediaRequest $request): JsonResponse
    {
        $validated = $request->validated();
        unset($validated['cover']);

        $media = new Media($validated);
        $media->creator_id = $request->user()->getAuthIdentifier();
        $coverPath = $request->file('cover')
            ? $this->storeCover($request->file('cover'))
            : null;
        $media->cover_path = $coverPath;

        try {
            $media->save();
        } catch (Throwable $exception) {
            if ($coverPath !== null) {
                $this->deleteCover($coverPath);
            }

            throw $exception;
        }

        return (new MediaResource($media))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function show(Media $media): MediaResource
    {
        return new MediaResource($media->load('users'));
    }

    public function creatorShow(Request $request, Media $media): MediaResource
    {
        $this->authorizeCreator($request, $media);

        return new MediaResource($media->load('users'));
    }

    public function update(UpdateMediaRequest $request, Media $media): MediaResource
    {
        $this->authorizeCreator($request, $media);
        $validated = $request->validated();
        unset($validated['cover']);

        $oldCoverPath = $media->cover_path;
        $newCoverPath = null;
        $uploadedCover = $request->file('cover');

        if ($uploadedCover instanceof UploadedFile) {
            $newCoverPath = $this->storeCover($uploadedCover);
            $media->cover_path = $newCoverPath;
            $media->cover_url = null;
        } elseif (array_key_exists('cover_url', $validated)) {
            $media->cover_path = null;
        }

        $media->fill($validated);

        try {
            $media->save();
        } catch (Throwable $exception) {
            if ($newCoverPath !== null) {
                $this->deleteCover($newCoverPath);
            }

            throw $exception;
        }

        $coverWasReplaced = $uploadedCover instanceof UploadedFile
            || array_key_exists('cover_url', $validated);

        if ($oldCoverPath !== null && $oldCoverPath !== $newCoverPath && $coverWasReplaced) {
            $this->deleteCover($oldCoverPath);
        }

        return new MediaResource($media->refresh());
    }

    public function destroy(Request $request, Media $media): Response
    {
        $this->authorizeCreator($request, $media);
        $coverPath = $media->cover_path;
        $media->delete();
        $this->deleteCover($coverPath);

        return response()->noContent();
    }

    private function storeCover(UploadedFile $cover): string
    {
        $path = $cover->store('media/covers', 'public');

        if ($path === false) {
            throw new RuntimeException('Unable to store the uploaded cover.');
        }

        return $path;
    }

    private function deleteCover(?string $path): void
    {
        if ($path !== null && Storage::disk('public')->exists($path) && ! Storage::disk('public')->delete($path)) {
            throw new RuntimeException('Unable to remove the stored cover.');
        }
    }

    private function authorizeCreator(Request $request, Media $media): void
    {
        abort_unless(
            (string) $media->creator_id === (string) $request->user()->getAuthIdentifier(),
            Response::HTTP_FORBIDDEN,
        );
    }
}
