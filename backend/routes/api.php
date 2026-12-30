<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\UserCollectionController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);

    Route::middleware('auth:api')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

Route::apiResource('media', MediaController::class)
    ->only(['index', 'show'])
    ->parameters(['media' => 'media']);

Route::middleware(['auth:api', 'role:creator'])->group(function () {
    Route::prefix('creator')->name('creator.')->group(function () {
        Route::get('media', [MediaController::class, 'creatorIndex'])
            ->name('media.index');
        Route::post('media', [MediaController::class, 'store'])
            ->name('media.store');
        Route::get('media/{media}', [MediaController::class, 'creatorShow'])
            ->name('media.show');
        Route::put('media/{media}', [MediaController::class, 'update'])
            ->name('media.update');
        Route::patch('media/{media}', [MediaController::class, 'update'])
            ->name('media.update');
        Route::delete('media/{media}', [MediaController::class, 'destroy'])
            ->name('media.destroy');
    });

    Route::apiResource('media', MediaController::class)
        ->except(['index', 'show'])
        ->parameters(['media' => 'media']);
});

Route::middleware(['auth:api', 'role:user,creator'])->group(function () {
    Route::get('/users/{user}/collection', [UserCollectionController::class, 'index'])
        ->name('users.collection.index');
    Route::post('/users/{user}/collection/{media}', [UserCollectionController::class, 'store'])
        ->name('users.collection.store');
    Route::delete('/users/{user}/collection/{media}', [UserCollectionController::class, 'destroy'])
        ->name('users.collection.destroy');
});

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:api');
