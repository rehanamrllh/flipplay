<?php

namespace App\Providers;

use App\Guards\JwtRequestGuard;
use App\Services\JwtService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Auth::extend('jwt', function ($app, string $name, array $config): JwtRequestGuard {
            $guard = new JwtRequestGuard(
                fn (Request $request) => $app->make(JwtService::class)->authenticate($request->bearerToken()),
                $app['request'],
                $app['auth']->createUserProvider($config['provider'] ?? null)
            );

            $app->refresh('request', $guard, 'setRequest');

            return $guard;
        });
    }
}
