<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class MediaResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'creator_id' => $this->creator_id,
            'title' => $this->title,
            'type' => $this->type,
            'genre' => $this->genre,
            'description' => $this->description,
            'cover_url' => $this->cover_path === null
                ? $this->cover_url
                : url(Storage::disk('public')->url($this->cover_path)),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'users' => UserResource::collection($this->whenLoaded('users')),
        ];
    }
}
