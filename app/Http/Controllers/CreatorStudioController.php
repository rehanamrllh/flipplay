<?php

namespace App\Http\Controllers;

use App\Http\Requests\MediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class CreatorStudioController extends Controller
{
    public function index()
    {
        return MediaResource::collection(Media::with('users')->latest()->paginate(10));
    }

    public function show(Media $medium): MediaResource
    {
        return new MediaResource($medium->load('users'));
    }

    public function store(MediaRequest $request): MediaResource
    {
        $data = $request->safe()->except('image');
        if ($request->hasFile('image')) {
            $data['image_path'] = $request->file('image')->store('media', 'public');
        }

        return new MediaResource(Media::create($data));
    }

    public function update(MediaRequest $request, Media $medium): MediaResource
    {
        $data = $request->safe()->except('image');
        if ($request->hasFile('image')) {
            if ($medium->image_path) {
                Storage::disk('public')->delete($medium->image_path);
            }
            $data['image_path'] = $request->file('image')->store('media', 'public');
        }
        $medium->update($data);

        return new MediaResource($medium->load('users'));
    }

    public function destroy(Media $medium): JsonResponse
    {
        if ($medium->image_path) {
            Storage::disk('public')->delete($medium->image_path);
        }
        $medium->delete();

        return response()->json(['message' => 'Media berhasil dihapus.']);
    }
}
