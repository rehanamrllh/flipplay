<?php

namespace App\Services;

use App\Models\JwtToken;
use App\Models\User;
use Illuminate\Support\Str;
use RuntimeException;

class JwtService
{
    public function issue(User $user): string
    {
        $now = time();
        $expiresAt = $now + (int) config('auth.jwt_ttl', 60 * 24);
        $header = $this->encode(['alg' => 'HS256', 'typ' => 'JWT']);
        $jti = (string) Str::uuid();
        $payload = $this->encode([
            'iss' => config('app.url'),
            'sub' => $user->getKey(),
            'iat' => $now,
            'exp' => $expiresAt,
            'jti' => $jti,
        ]);
        $token = $header.'.'.$payload;
        $signature = $this->sign($token);

        $user->jwtTokens()->create([
            'jti' => $jti,
            'expires_at' => date('Y-m-d H:i:s', $expiresAt),
        ]);

        return $token.'.'.$signature;
    }

    /**
     * @return array{sub: int|string, jti: string, exp: int}
     */
    public function decode(string $token): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3 || ! hash_equals($this->sign($parts[0].'.'.$parts[1]), $parts[2])) {
            throw new RuntimeException('Token JWT tidak valid.');
        }

        $payload = json_decode($this->decodePart($parts[1]), true);
        if (! is_array($payload) || ! isset($payload['sub'], $payload['jti'], $payload['exp']) || $payload['exp'] < time()) {
            throw new RuntimeException('Token JWT sudah kedaluwarsa atau tidak valid.');
        }

        return $payload;
    }

    public function authenticate(?string $token): ?User
    {
        if ($token === null || $token === '') {
            return null;
        }

        try {
            $payload = $this->decode($token);
        } catch (RuntimeException) {
            return null;
        }

        $record = JwtToken::with('user')
            ->where('jti', $payload['jti'])
            ->whereNull('revoked_at')
            ->where('expires_at', '>', now())
            ->first();
        $user = $record?->user;

        if (! $user || (string) $user->getKey() !== (string) $payload['sub']) {
            return null;
        }

        return $user;
    }

    private function sign(string $value): string
    {
        return $this->encodeBinary(hash_hmac('sha256', $value, $this->key(), true));
    }

    private function key(): string
    {
        $key = (string) config('app.key');
        if ($key === '') {
            throw new RuntimeException('APP_KEY belum dikonfigurasi.');
        }

        if (! str_starts_with($key, 'base64:')) {
            return $key;
        }

        $decoded = base64_decode(substr($key, 7), true);
        if ($decoded === false) {
            throw new RuntimeException('APP_KEY base64 tidak valid.');
        }

        return $decoded;
    }

    private function encode(array $value): string
    {
        return $this->encodeBinary(json_encode($value, JSON_THROW_ON_ERROR));
    }

    private function encodeBinary(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }

    private function decodePart(string $value): string
    {
        $decoded = base64_decode(
            strtr($value, '-_', '+/').str_repeat('=', (4 - strlen($value) % 4) % 4),
            true
        );
        if ($decoded === false) {
            throw new RuntimeException('Payload JWT tidak valid.');
        }

        return $decoded;
    }
}
