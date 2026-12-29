<?php

namespace App\Http\Controllers;

use App\Http\Resources\PublicSharedMediaResource;
use App\Http\Resources\ShareLinkResource;
use App\Models\ShareLink;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ShareLinkController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $links = ShareLink::query()
            ->where('user_id', $request->user()->id)
            ->whereNull('revoked_at')
            ->with('media')
            ->latest()
            ->get();

        return ShareLinkResource::collection($links);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'media_id' => ['required', 'integer', 'exists:media,id'],
        ]);

        $shareLink = new ShareLink();
        $shareLink->token = ShareLink::generateUniqueToken();
        $shareLink->user_id = $request->user()->id;
        $shareLink->media_id = $validated['media_id'];
        $shareLink->expires_at = now()->addHours(24);
        $shareLink->save();
        $shareLink->load('media');

        return (new ShareLinkResource($shareLink))
            ->additional(['message' => 'Tautan berbagi berhasil dibuat.'])
            ->response()
            ->setStatusCode(201);
    }

    public function show(string $token): PublicSharedMediaResource|JsonResponse
    {
        $shareLink = ShareLink::query()
            ->where('token', $token)
            ->first();

        if (! $shareLink) {
            return response()->json([
                'message' => 'Tautan berbagi tidak ditemukan.',
            ], 404);
        }

        if ($shareLink->isRevoked()) {
            return response()->json([
                'message' => 'Tautan berbagi sudah dicabut.',
            ], 410);
        }

        if ($shareLink->isExpired()) {
            return response()->json([
                'message' => 'Tautan berbagi sudah kedaluwarsa.',
            ], 410);
        }

        $media = $shareLink->media;
        if (! $media) {
            return response()->json([
                'message' => 'Tautan berbagi tidak ditemukan.',
            ], 404);
        }

        return new PublicSharedMediaResource($media);
    }

    public function destroy(Request $request, ShareLink $shareLink): JsonResponse
    {
        if ($shareLink->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Kamu tidak memiliki izin untuk mencabut tautan ini.',
            ], 403);
        }

        if ($shareLink->isRevoked()) {
            return response()->json([
                'message' => 'Tautan berbagi sudah dicabut sebelumnya.',
            ], 410);
        }

        $shareLink->revoked_at = now();
        $shareLink->save();

        return response()->json([
            'message' => 'Tautan berbagi berhasil dicabut.',
        ]);
    }
}
