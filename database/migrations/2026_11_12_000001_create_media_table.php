<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('media', function (Blueprint $table): void {
            $table->id();
            $table->string('title')->unique();
            $table->enum('type', ['Anime', 'Manga']);
            $table->string('genre');
            $table->unsignedSmallInteger('release_year');
            $table->unsignedInteger('episodes')->nullable();
            $table->unsignedInteger('chapters')->nullable();
            $table->string('image_path')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('media');
    }
};
