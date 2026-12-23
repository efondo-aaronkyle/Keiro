<?php

declare(strict_types=1);

namespace App\Providers;

use App\Domain\Contracts\ShiftCalculatorInterface;
use App\Domain\Contracts\SyncConflictResolverInterface;
use App\Domain\Strategies\LastWriteWinsResolver;
use App\Domain\Strategies\OvertimeAwareShiftCalculator;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

final class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(ShiftCalculatorInterface::class, OvertimeAwareShiftCalculator::class);
        $this->app->bind(SyncConflictResolverInterface::class, LastWriteWinsResolver::class);
    }

    public function boot(): void
    {
        RateLimiter::for('auth', static function (Request $request): Limit {
            $email = strtolower((string) $request->input('email', ''));

            return Limit::perMinute(10)->by($email.'|'.$request->ip());
        });

        RateLimiter::for('sync', static function (Request $request): Limit {
            $user = $request->user();
            $key = $user !== null ? (string) $user->getAuthIdentifier() : (string) $request->ip();

            return Limit::perMinute(60)->by($key);
        });

        RateLimiter::for('exports', static function (Request $request): Limit {
            $user = $request->user();
            $key = $user !== null ? (string) $user->getAuthIdentifier() : (string) $request->ip();

            return Limit::perMinute(15)->by($key);
        });
    }
}
