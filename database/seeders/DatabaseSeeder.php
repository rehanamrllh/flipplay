<?php

namespace Database\Seeders;

use App\Models\Media;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $rehan = User::updateOrCreate(
            ['email' => 'rehan@example.com'],
            [
            'name' => 'Rehan',
            'password' => 'password',
            'role' => 'creator',
            ],
        );

        $aceng = User::updateOrCreate(
            ['email' => 'aceng@example.com'],
            ['name' => 'Aceng', 'password' => 'password', 'role' => 'user'],
        );

        $nisa = User::updateOrCreate(
            ['email' => 'nisa@example.com'],
            ['name' => 'Nisa', 'password' => 'password', 'role' => 'user'],
        );

        $bima = User::updateOrCreate(
            ['email' => 'bima@example.com'],
            ['name' => 'Bima', 'password' => 'password', 'role' => 'user'],
        );

        $mediaData = [
            ['One Piece', 'Anime', 'Action', 1999, 1155, null,],
            ['Chainsaw Man', 'Manga', 'Action', 2018, null, 145],
            ['Jujutsu Kaisen', 'Anime', 'Action', 2020, 24, null],
            ['Demon Slayer', 'Anime', 'Adventure', 2019, 63, null],
            ['Attack on Titan', 'Anime', 'Drama', 2013, 89, null],
            ['Spy x Family', 'Anime', 'Comedy', 2022, 37, null],
            ['Solo Leveling', 'Manga', 'Fantasy', 2018, null, 201],
            ['Blue Lock', 'Manga', 'Sports', 2018, null, 280],
            ['Vinland Saga', 'Manga', 'Adventure', 2013, null, 220],
            ['Naruto', 'Anime', 'Adventure', 2002, 220, null],
            ['Your Name', 'Anime', 'Romance', 2016, 1, null],
            ['Oshi no Ko', 'Manga', 'Drama', 2020, null, 162],
            ['Frieren', 'Manga', 'Fantasy', 2020, null, 150],
            ['Haikyuu!!', 'Anime', 'Sports', 2014, 85, null],
        ];

        $media = [];
        foreach ($mediaData as [$title, $type, $genre, $year, $episodes, $chapters]) {
            $media[$title] = Media::updateOrCreate(
                ['title' => $title],
                compact('type', 'genre', 'episodes', 'chapters') + [
                    'release_year' => $year,
                    'image_path' => $title === 'One Piece' ? 'media/one.jpg' : null,
                ],
            );
        }

        $rehan->media()->sync(array_map(
            fn (string $title): int => $media[$title]->id,
            ['One Piece', 'Chainsaw Man', 'Jujutsu Kaisen', 'Frieren', 'Blue Lock'],
        ));
        $aceng->media()->sync(array_map(
            fn (string $title): int => $media[$title]->id,
            ['One Piece', 'Jujutsu Kaisen', 'Naruto', 'Attack on Titan'],
        ));
        $nisa->media()->sync(array_map(
            fn (string $title): int => $media[$title]->id,
            ['Demon Slayer', 'Spy x Family', 'Your Name', 'Oshi no Ko'],
        ));
        $bima->media()->sync(array_map(
            fn (string $title): int => $media[$title]->id,
            ['Solo Leveling', 'Blue Lock', 'Haikyuu!!', 'Vinland Saga'],
        ));
    }
}
