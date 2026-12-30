<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\Media;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class UserCollectionController extends Controller
{
    public function index(Request $request, User $user): UserResource
    {
        $this->authorizeOwner($request, $user);

        return new UserResource($user->load('media'));
    }

    public function store(Request $request, User $user, Media $media): JsonResponse
    {
        $this->authorizeOwner($request, $user);

        $alreadyInCollection = $user->media()
            ->where('media.id', $media->id)
            ->exists();

        if ($alreadyInCollection) {
            return response()->json([
                'message' => 'Media sudah ada di koleksi pengguna ini.',
            ], Response::HTTP_CONFLICT);
        }

        $user->media()->attach($media->id);

        return (new UserResource($user->load('media')))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function destroy(Request $request, User $user, Media $media): UserResource|JsonResponse
    {
        $this->authorizeOwner($request, $user);

        $removed = $user->media()->detach($media->id);

        if ($removed === 0) {
            return response()->json([
                'message' => 'Media tidak ditemukan di koleksi pengguna ini.',
            ], Response::HTTP_NOT_FOUND);
        }

        return new UserResource($user->load('media'));
    }

    private function authorizeOwner(Request $request, User $user): void
    {
        abort_unless($request->user()->is($user), Response::HTTP_FORBIDDEN);
    }
}
