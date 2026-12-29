<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\ShareLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShareLinkTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_manage_share_links(): void
    {
        $media = $this->createMedia();
        $user = User::factory()->create(['role' => 'user']);
        $shareLink = $this->createShareLink($user, $media);

        $this->getJson('/api/share-links')->assertUnauthorized();
        $this->postJson('/api/share-links', ['media_id' => $media->id])->assertUnauthorized();
        $this->deleteJson("/api/share-links/{$shareLink->id}")->assertUnauthorized();
    }

    public function test_user_can_create_share_link_with_backend_token_and_24h_expiry(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $otherUser = User::factory()->create(['role' => 'user']);
        $media = $this->createMedia('One Piece');
        $before = now();
        $token = $this->tokenFor($user);

        $response = $this->withToken($token)->postJson('/api/share-links', [
            'media_id' => $media->id,
            'token' => 'custom-short',
            'user_id' => $otherUser->id,
            'expires_at' => '2030-01-01T00:00:00Z',
        ]);

        $after = now();

        $response->assertCreated()
            ->assertJsonPath('message', 'Tautan berbagi berhasil dibuat.')
            ->assertJsonPath('data.media_id', $media->id)
            ->assertJsonPath('data.media_title', 'One Piece')
            ->assertJsonPath('data.is_expired', false);

        $generatedToken = (string) $response->json('data.token');
        $this->assertGreaterThanOrEqual(20, strlen($generatedToken));
        $this->assertNotSame('custom-short', $generatedToken);

        $stored = ShareLink::where('token', $generatedToken)->firstOrFail();
        $this->assertSame($user->id, $stored->user_id);
        $this->assertSame($media->id, $stored->media_id);
        $this->assertTrue($stored->expires_at->betweenIncluded(
            $before->copy()->addHours(24)->subSeconds(2),
            $after->copy()->addHours(24)->addSeconds(2),
        ));
    }

    public function test_same_media_can_have_multiple_share_links(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $media = $this->createMedia();
        $jwt = $this->tokenFor($user);

        $first = $this->withToken($jwt)->postJson('/api/share-links', [
            'media_id' => $media->id,
        ])->assertCreated()->json('data.token');

        $second = $this->withToken($jwt)->postJson('/api/share-links', [
            'media_id' => $media->id,
        ])->assertCreated()->json('data.token');

        $this->assertNotSame($first, $second);
        $this->assertSame(2, ShareLink::where('media_id', $media->id)->count());
    }

    public function test_user_only_sees_own_links_including_expired_until_revoked(): void
    {
        $owner = User::factory()->create(['role' => 'user']);
        $other = User::factory()->create(['role' => 'user']);
        $media = $this->createMedia('Frieren');

        $activeLink = $this->createShareLink($owner, $media);
        $expiredLink = $this->createShareLink($owner, $media, now()->subHour());
        $revokedLink = $this->createShareLink($owner, $media, now()->addHours(12), now()->subMinute());
        $otherLink = $this->createShareLink($other, $media);

        $response = $this->withToken($this->tokenFor($owner))
            ->getJson('/api/share-links')
            ->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->all();

        $this->assertContains($activeLink->id, $ids);
        $this->assertContains($expiredLink->id, $ids);
        $this->assertNotContains($revokedLink->id, $ids);
        $this->assertNotContains($otherLink->id, $ids);

        $expiredEntry = collect($response->json('data'))->firstWhere('id', $expiredLink->id);
        $this->assertTrue($expiredEntry['is_expired']);
        $this->assertSame('Frieren', $expiredEntry['media_title']);
    }

    public function test_public_can_open_valid_share_link_without_creator_identity(): void
    {
        $owner = User::factory()->create([
            'name' => 'Secret Owner',
            'email' => 'secret@example.com',
            'role' => 'user',
        ]);
        $media = $this->createMedia('Jujutsu Kaisen');
        $shareLink = $this->createShareLink($owner, $media);

        $response = $this->getJson("/api/share-links/{$shareLink->token}")
            ->assertOk()
            ->assertJsonPath('data.title', 'Jujutsu Kaisen')
            ->assertJsonPath('data.type', 'Anime')
            ->assertJsonMissingPath('data.users')
            ->assertJsonMissingPath('data.user_id')
            ->assertJsonMissingPath('data.email')
            ->assertJsonMissingPath('data.name');

        $this->assertStringNotContainsString('Secret Owner', $response->getContent());
        $this->assertStringNotContainsString('secret@example.com', $response->getContent());
        $this->assertStringNotContainsString((string) $shareLink->token, $response->getContent());
        $this->assertSame(
            ['id', 'title', 'type', 'genre', 'release_year', 'episodes', 'chapters', 'image_url'],
            array_keys($response->json('data')),
        );
    }

    public function test_opening_unknown_expired_or_revoked_link_is_rejected_without_media_data(): void
    {
        $owner = User::factory()->create(['role' => 'user']);
        $media = $this->createMedia('Secret Title');

        $expiredLink = $this->createShareLink($owner, $media, now()->subMinute());
        $revokedLink = $this->createShareLink($owner, $media, now()->addHours(12), now());

        $missingResponse = $this->getJson('/api/share-links/'.str_repeat('a', 40))
            ->assertNotFound()
            ->assertJsonMissingPath('data');
        $this->assertStringNotContainsString('Secret Title', $missingResponse->getContent());

        $expiredResponse = $this->getJson("/api/share-links/{$expiredLink->token}")
            ->assertStatus(410)
            ->assertJsonMissingPath('data');
        $this->assertStringNotContainsString('Secret Title', $expiredResponse->getContent());

        $revokedResponse = $this->getJson("/api/share-links/{$revokedLink->token}")
            ->assertStatus(410)
            ->assertJsonMissingPath('data');
        $this->assertStringNotContainsString('Secret Title', $revokedResponse->getContent());
    }

    public function test_owner_can_revoke_link_and_other_user_cannot(): void
    {
        $owner = User::factory()->create(['role' => 'user']);
        $other = User::factory()->create(['role' => 'user']);
        $media = $this->createMedia('Chainsaw Man');
        $shareLink = $this->createShareLink($owner, $media);

        $this->withToken($this->tokenFor($other))
            ->deleteJson("/api/share-links/{$shareLink->id}")
            ->assertForbidden();

        $this->assertNull($shareLink->fresh()->revoked_at);

        $this->withToken($this->tokenFor($owner))
            ->deleteJson("/api/share-links/{$shareLink->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Tautan berbagi berhasil dicabut.');

        $this->assertNotNull($shareLink->fresh()->revoked_at);

        $this->getJson("/api/share-links/{$shareLink->token}")
            ->assertStatus(410)
            ->assertJsonMissingPath('data');
    }

    private function createMedia(string $title = 'Test Media'): Media
    {
        return Media::create([
            'title' => $title,
            'type' => 'Anime',
            'genre' => 'Action',
            'release_year' => 2024,
            'episodes' => 12,
        ]);
    }

    private function createShareLink(
        User $user,
        Media $media,
        ?\DateTimeInterface $expiresAt = null,
        ?\DateTimeInterface $revokedAt = null,
    ): ShareLink {
        $link = new ShareLink();
        $link->token = ShareLink::generateUniqueToken();
        $link->user_id = $user->id;
        $link->media_id = $media->id;
        $link->expires_at = $expiresAt ?? now()->addHours(24);
        $link->revoked_at = $revokedAt;
        $link->save();

        return $link;
    }

    private function tokenFor(User $user): string
    {
        return $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->json('token');
    }
}
