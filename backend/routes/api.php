<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\InternshipProfileController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SyncController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', HealthController::class)->name('api.v1.health');

    Route::prefix('auth')->middleware('throttle:auth')->group(function (): void {
        Route::post('/register', [AuthController::class, 'register'])->name('api.v1.auth.register');
        Route::post('/login', [AuthController::class, 'login'])->name('api.v1.auth.login');
    });

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/auth/me', [AuthController::class, 'me'])->name('api.v1.auth.me');
        Route::post('/auth/logout', [AuthController::class, 'logout'])->name('api.v1.auth.logout');

        Route::get('/profile', [InternshipProfileController::class, 'show'])->name('api.v1.profile.show');
        Route::put('/profile', [InternshipProfileController::class, 'update'])->name('api.v1.profile.update');

        Route::middleware('throttle:sync')->group(function (): void {
            Route::post('/sync', [SyncController::class, 'push'])->name('api.v1.sync.push');
            Route::get('/sync', [SyncController::class, 'pull'])->name('api.v1.sync.pull');
        });

        Route::prefix('reports')->middleware('throttle:exports')->group(function (): void {
            Route::get('/dtr.pdf', [ReportController::class, 'dtrPdf'])->name('api.v1.reports.dtr');
            Route::get('/standup.md', [ReportController::class, 'standupMarkdown'])->name('api.v1.reports.standup');
            Route::post('/weekly.pdf', [ReportController::class, 'weeklyPdf'])->name('api.v1.reports.weekly');
            Route::post('/summary.pdf', [ReportController::class, 'summaryPdf'])->name('api.v1.reports.summary');
        });
    });
});
