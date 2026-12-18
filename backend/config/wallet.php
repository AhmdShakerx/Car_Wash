<?php

return [
    'brand' => [
        'name' => env('WALLET_BRAND_NAME', 'Dana Car Wash'),
        'name_ar' => env('WALLET_BRAND_NAME_AR', 'مغسلة دانا للسيارات'),
        'background_color' => env('WALLET_BG_COLOR', '#1F4E5F'),
        'foreground_color' => env('WALLET_FG_COLOR', '#FCFBF9'),
        'label_color' => env('WALLET_LABEL_COLOR', '#EBF2F4'),
    ],

    'apple' => [
        'enabled' => (bool) env('APPLE_WALLET_ENABLED', false),
        'pass_type_id' => (string) env('APPLE_PASS_TYPE_ID', ''),
        'team_id' => (string) env('APPLE_TEAM_ID', ''),
        'organization_name' => (string) env('APPLE_ORG_NAME', 'Dana Car Wash'),
        'cert_p12_path' => (string) env('APPLE_CERT_P12_PATH', storage_path('app/wallet/apple/pass.p12')),
        'cert_password' => (string) env('APPLE_CERT_PASSWORD', ''),
        'wwdr_cert_path' => (string) env('APPLE_WWDR_CERT_PATH', storage_path('app/wallet/apple/AppleWWDRCAG4.pem')),
        'apns_production' => (bool) env('APPLE_APNS_PRODUCTION', true),
        'web_service_url' => rtrim((string) env('APPLE_WEB_SERVICE_URL', env('APP_URL', 'https://wash.danadp.com')), '/'),
    ],

    'google' => [
        'enabled' => (bool) env('GOOGLE_WALLET_ENABLED', false),
        'issuer_id' => (string) env('GOOGLE_WALLET_ISSUER_ID', ''),
        'class_suffix' => (string) env('GOOGLE_WALLET_CLASS_SUFFIX', 'carwash_loyalty_v1'),
        'service_account_json' => (string) env('GOOGLE_WALLET_SERVICE_ACCOUNT_JSON', storage_path('app/wallet/google/service-account.json')),
        'issuer_name' => (string) env('GOOGLE_WALLET_ISSUER_NAME', 'Dana Car Wash'),
        'program_name' => (string) env('GOOGLE_WALLET_PROGRAM_NAME', 'بطاقة الولاء الرقمية'),
        'logo_url' => (string) env('GOOGLE_WALLET_LOGO_URL', ''),
    ],
];
