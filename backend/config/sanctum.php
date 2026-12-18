<?php

use Laravel\Sanctum\Sanctum;

$frontendHost = parse_url((string) env('FRONTEND_URL', ''), PHP_URL_HOST);
$frontendPort = parse_url((string) env('FRONTEND_URL', ''), PHP_URL_PORT);
$frontendDomain = $frontendHost
    ? $frontendHost . ($frontendPort ? ':' . $frontendPort : '')
    : null;

$defaultStateful = array_values(array_unique(array_filter([
    'localhost',
    'localhost:5173',
    '127.0.0.1',
    '127.0.0.1:5173',
    $frontendDomain,
    parse_url((string) env('APP_URL', ''), PHP_URL_HOST),
])));

return [
    'stateful' => explode(',', (string) env(
        'SANCTUM_STATEFUL_DOMAINS',
        implode(',', $defaultStateful)
    )),

    'guard' => ['web'],

    'expiration' => env('SANCTUM_TOKEN_EXPIRATION', null),

    'token_prefix' => env('SANCTUM_TOKEN_PREFIX', ''),

    'middleware' => [
        'authenticate_session' => Laravel\Sanctum\Http\Middleware\AuthenticateSession::class,
        'encrypt_cookies' => Illuminate\Cookie\Middleware\EncryptCookies::class,
        'validate_csrf_token' => Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class,
    ],
];
