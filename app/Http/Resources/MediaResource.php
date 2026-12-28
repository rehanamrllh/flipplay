<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MediaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'type' => $this->type,
            'genre' => $this->genre,
            'release_year' => $this->release_year,
            'episodes' => $this->episodes,
            'chapters' => $this->chapters,
            'image_url' => $this->image_path
                ? asset('storage/'.$this->image_path)
                : null,
            'users' => UserResource::collection($this->whenLoaded('users')),
        ];
    }
}
