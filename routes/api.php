<?php

use App\Http\Controllers\CollectionController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CreatorStudioController;
use App\Http\Controllers\MediaController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function (): void {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);

    Route::middleware('auth:api')->group(function (): void {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::apiResource('media', MediaController::class)
    ->only(['index', 'show'])
    ->parameters(['media' => 'medium']);

Route::get('/users/{user}/collection', [CollectionController::class, 'index']);
Route::post('/users/{user}/collection/{medium}', [CollectionController::class, 'store']);
Route::delete('/users/{user}/collection/{medium}', [CollectionController::class, 'destroy']);

Route::middleware(['auth:api', 'role:creator'])->group(function (): void {
    Route::apiResource('media', MediaController::class)
        ->only(['store', 'update', 'destroy'])
        ->parameters(['media' => 'medium']);

    Route::prefix('creator/studio')->group(function (): void {
        Route::apiResource('media', CreatorStudioController::class)
            ->parameters(['media' => 'medium']);
    });
});
