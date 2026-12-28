<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AuthAndCreatorStudioTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_login_view_profile_and_logout(): void
    {
        $this->getJson('/api/auth/me')->assertUnauthorized();

        $this->postJson('/api/auth/register', [
            'name' => 'Viewer',
            'email' => 'viewer@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])->assertCreated()
            ->assertJsonPath('user.role', 'user');

        $login = $this->postJson('/api/auth/login', [
            'email' => 'viewer@example.com',
            'password' => 'password',
        ])->assertOk();
        $token = $login->json('token');

        $this->withToken($token)->getJson('/api/auth/me')->assertOk()
            ->assertJsonPath('data.role', 'user');
        $this->withToken($token)->postJson('/api/auth/logout')->assertOk();
        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_only_creator_can_use_creator_studio_and_upload_images(): void
    {
        Storage::fake('public');
        $userToken = $this->tokenFor(User::factory()->create(['role' => 'user']));
        $this->withToken($userToken)->getJson('/api/creator/studio/media')->assertForbidden();

        $creatorToken = $this->tokenFor(User::factory()->create(['role' => 'creator']));
        $response = $this->withToken($creatorToken)->post('/api/creator/studio/media', [
            'title' => 'Uploaded Media',
            'type' => 'Anime',
            'genre' => 'Adventure',
            'release_year' => 2024,
            'episodes' => 12,
            'image' => UploadedFile::fake()->image('cover.png'),
        ]);

        $response->assertCreated()->assertJsonPath('data.title', 'Uploaded Media');
        $imagePath = ltrim((string) parse_url($response->json('data.image_url'), PHP_URL_PATH), '/');
        $this->assertTrue(Storage::disk('public')->exists(substr($imagePath, strlen('storage/'))));
    }

    public function test_creator_studio_rejects_invalid_image(): void
    {
        Storage::fake('public');
        $token = $this->tokenFor(User::factory()->create(['role' => 'creator']));

        $this->withToken($token)->withHeaders(['Accept' => 'application/json'])
            ->post('/api/creator/studio/media', [
                'title' => 'Invalid Upload',
                'type' => 'Anime',
                'genre' => 'Adventure',
                'release_year' => 2024,
                'episodes' => 12,
                'image' => UploadedFile::fake()->create('script.txt', 10, 'text/plain'),
            ])->assertUnprocessable();
    }

    public function test_creator_can_update_media_with_method_spoofing_and_upload_cover(): void
    {
        Storage::fake('public');
        $token = $this->tokenFor(User::factory()->create(['role' => 'creator']));
        $media = Media::create([
            'title' => 'Media Before Edit',
            'type' => 'Anime',
            'genre' => 'Action',
            'release_year' => 2020,
            'episodes' => 12,
        ]);

        $response = $this->withToken($token)->post("/api/creator/studio/media/{$media->id}", [
            '_method' => 'PATCH',
            'title' => 'Media After Edit',
            'type' => 'Manga',
            'genre' => 'Adventure',
            'release_year' => 2024,
            'chapters' => 36,
            'image' => UploadedFile::fake()->image('edited-cover.png'),
        ]);

        $response->assertOk()
            ->assertJsonPath('data.title', 'Media After Edit')
            ->assertJsonPath('data.type', 'Manga')
            ->assertJsonPath('data.chapters', 36);
        $this->assertDatabaseHas('media', [
            'id' => $media->id,
            'title' => 'Media After Edit',
        ]);

        $imagePath = ltrim((string) parse_url($response->json('data.image_url'), PHP_URL_PATH), '/');
        $this->assertTrue(Storage::disk('public')->exists(substr($imagePath, strlen('storage/'))));
    }

    public function test_creator_can_delete_media_and_receives_success_message(): void
    {
        $token = $this->tokenFor(User::factory()->create(['role' => 'creator']));
        $media = Media::create([
            'title' => 'Media To Delete',
            'type' => 'Anime',
            'genre' => 'Action',
            'release_year' => 2024,
            'episodes' => 12,
        ]);

        $this->withToken($token)->deleteJson("/api/creator/studio/media/{$media->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Media berhasil dihapus.');

        $this->assertDatabaseMissing('media', ['id' => $media->id]);
    }

    private function tokenFor(User $user): string
    {
        return $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->json('token');
    }
}
