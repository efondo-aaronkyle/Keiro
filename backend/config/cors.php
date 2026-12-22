<?php

declare(strict_types=1);

$isLocal = env('APP_ENV', 'production') === 'local';

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter([
        env('FRONTEND_URL', 'http://localhost:5173'),
        'http://127.0.0.1:5173',
    ])),

    // Allow any localhost/127.0.0.1 Vite port (5173, 5174, 5175...) strictly in local dev
    'allowed_origins_patterns' => $isLocal
        ? ['#^http://(localhost|127\.0\.0\.1)(:\d+)?$#']
        : [],

    'allowed_headers' => ['*'],

    'exposed_headers' => ['Content-Disposition'],

    'max_age' => 0,

    'supports_credentials' => true,
];
