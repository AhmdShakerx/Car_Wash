<?php

namespace App\Services\Wallet;

use App\Enums\WashType;
use App\Models\LoyaltySetting;
use App\Models\Vehicle;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class GoogleWalletService
{
    private const SAVE_BASE_URL = 'https://pay.google.com/gp/v/save/';
    private const WALLET_OBJECTS_BASE = 'https://walletobjects.googleapis.com/walletobjects/v1';
    private const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';

    public function isConfigured(): bool
    {
        if (!config('wallet.google.enabled')) {
            return false;
        }

        $issuerId = (string) config('wallet.google.issuer_id');
        $saPath = (string) config('wallet.google.service_account_json');

        return $issuerId !== ''
            && is_file($saPath)
            && is_readable($saPath)
            && extension_loaded('openssl');
    }

    public function classId(): string
    {
        $issuerId = trim((string) config('wallet.google.issuer_id'));
        $suffix = preg_replace('/[^A-Za-z0-9._-]/', '_', (string) config('wallet.google.class_suffix', 'carwash_loyalty_v1'));

        return "{$issuerId}.{$suffix}";
    }

    public function objectId(Vehicle $vehicle): string
    {
        $issuerId = trim((string) config('wallet.google.issuer_id'));
        $cleanToken = preg_replace('/[^A-Za-z0-9._-]/', '_', $vehicle->qr_token);

        return "{$issuerId}.vehicle_{$vehicle->id}_{$cleanToken}";
    }

    /**
     * Generate a signed RS256 Google Wallet "Add to Google Wallet" Save URL
     * embedding both LoyaltyClass (with car wash coordinates) and LoyaltyObject.
     */
    public function generateSaveUrl(Vehicle $vehicle): string
    {
        if (!$this->isConfigured()) {
            throw new RuntimeException('Google Wallet Service Account & Issuer ID are not configured yet.');
        }

        $credentials = $this->readServiceAccount();
        $settings = LoyaltySetting::current();

        $frontendOrigin = rtrim((string) config('webpush.frontend_url', 'https://carwash-azure.vercel.app'), '/');
        $appOrigin = rtrim((string) config('app.url', 'https://wash.danadp.com'), '/');

        $claims = [
            'iss' => $credentials['client_email'],
            'aud' => 'google',
            'typ' => 'savetowallet',
            'iat' => time(),
            'origins' => array_values(array_unique(array_filter([$frontendOrigin, $appOrigin]))),
            'payload' => [
                'loyaltyClasses' => [
                    $this->buildLoyaltyClass($settings),
                ],
                'loyaltyObjects' => [
                    $this->buildLoyaltyObject($vehicle, $settings),
                ],
            ],
        ];

        $jwt = $this->signJwt($claims, $credentials['private_key']);

        return self::SAVE_BASE_URL . $jwt;
    }

    /**
     * Build Google Wallet LoyaltyClass payload including geofence `locations`.
     */
    public function buildLoyaltyClass(LoyaltySetting $settings): array
    {
        $issuerName = (string) config('wallet.google.issuer_name', 'Dana Car Wash');
        $programName = (string) config('wallet.google.program_name', 'بطاقة الولاء الرقمية');
        $logoUrl = (string) config('wallet.google.logo_url', '');
        $frontendUrl = rtrim((string) config('webpush.frontend_url', 'https://carwash-azure.vercel.app'), '/');

        $defaultLogo = $logoUrl !== '' ? $logoUrl : ($frontendUrl . '/icon.svg');

        $classPayload = [
            'id' => $this->classId(),
            'issuerName' => $issuerName,
            'programName' => $programName,
            'reviewStatus' => 'UNDER_REVIEW',
            'hexBackgroundColor' => (string) config('wallet.brand.background_color', '#1F4E5F'),
            'programLogo' => [
                'sourceUri' => [
                    'uri' => $defaultLogo,
                ],
                'contentDescription' => [
                    'defaultValue' => [
                        'language' => 'ar',
                        'value' => $issuerName,
                    ],
                ],
            ],
        ];

        if ($settings->geofence_enabled && $settings->hasValidCoordinates()) {
            $classPayload['locations'] = [
                [
                    'latitude' => (float) $settings->carwash_latitude,
                    'longitude' => (float) $settings->carwash_longitude,
                ],
            ];
        }

        return $classPayload;
    }

    /**
     * Build Google Wallet LoyaltyObject payload for a specific customer vehicle.
     */
    public function buildLoyaltyObject(Vehicle $vehicle, LoyaltySetting $settings): array
    {
        $frontendUrl = rtrim((string) config('webpush.frontend_url', 'https://carwash-azure.vercel.app'), '/');
        $cardUrl = $frontendUrl . '/c/' . $vehicle->qr_token;
        $isVip = $vehicle->isVip($settings->vip_washes_threshold);
        $remaining = $vehicle->remainingWashesForFree($settings->paid_washes_required);
        $washEnum = $vehicle->last_wash_type ? WashType::tryFrom($vehicle->last_wash_type) : null;

        $pointsLabel = $vehicle->free_washes_available > 0
            ? "غسلة مجانية جاهزة ({$vehicle->free_washes_available})"
            : "{$vehicle->current_stamps} / {$settings->paid_washes_required}";

        $textModules = [
            [
                'id' => 'vehicle_info',
                'header' => 'السيارة',
                'body' => $vehicle->car_model . ($vehicle->plate_number ? " · {$vehicle->plate_number}" : ''),
            ],
            [
                'id' => 'remaining_washes',
                'header' => 'المتبقي للغسلة المجانية',
                'body' => $vehicle->free_washes_available > 0
                    ? 'لديك غسلة مجانية جاهزة للاستبدال!'
                    : "باقي {$remaining} غسلات — إجمالي زياراتك: {$vehicle->total_washes}",
            ],
        ];

        if ($vehicle->last_wash_at) {
            $textModules[] = [
                'id' => 'last_wash',
                'header' => 'آخر غسلة',
                'body' => $vehicle->last_wash_at->format('Y-m-d') . ($washEnum ? ' (' . $washEnum->labelAr() . ')' : ''),
            ];
        }

        if ($settings->is_promo_active && $settings->active_promo_title) {
            $textModules[] = [
                'id' => 'active_promo',
                'header' => 'عرض خاص',
                'body' => $settings->active_promo_title . ($settings->active_promo_description ? ' — ' . $settings->active_promo_description : ''),
            ];
        }

        $objectPayload = [
            'id' => $this->objectId($vehicle),
            'classId' => $this->classId(),
            'state' => 'ACTIVE',
            'accountId' => (string) $vehicle->id,
            'accountName' => $vehicle->owner_name,
            'loyaltyPoints' => [
                'label' => 'طوابع الولاء',
                'balance' => [
                    'string' => $pointsLabel,
                ],
            ],
            'secondaryLoyaltyPoints' => [
                'label' => 'الفئة',
                'balance' => [
                    'string' => $isVip ? ($settings->vip_tier_label ?: 'VIP Gold') : 'Standard',
                ],
            ],
            'barcode' => [
                'type' => 'QR_CODE',
                'value' => $cardUrl,
                'alternateText' => $vehicle->plate_number ?: $vehicle->car_model,
            ],
            'textModulesData' => $textModules,
            'linksModuleData' => [
                'uris' => [
                    [
                        'uri' => $cardUrl,
                        'description' => 'فتح البطاقة الرقمية والإشعارات',
                        'id' => 'digital_card_link',
                    ],
                ],
            ],
        ];

        if ($settings->geofence_enabled && $settings->hasValidCoordinates()) {
            $objectPayload['locations'] = [
                [
                    'latitude' => (float) $settings->carwash_latitude,
                    'longitude' => (float) $settings->carwash_longitude,
                ],
            ];
        }

        return $objectPayload;
    }

    /**
     * PATCH Google Wallet LoyaltyObject (and optionally push a Wallet message) via Google Wallet REST API.
     */
    public function patchVehicleObject(Vehicle $vehicle, ?string $pushHeader = null, ?string $pushBody = null): bool
    {
        if (!$this->isConfigured()) {
            return false;
        }

        try {
            $accessToken = $this->fetchAccessToken();
            $settings = LoyaltySetting::current();

            // Sync class geofence coordinates too so changes in admin coordinates propagate
            $classIdEncoded = rawurlencode($this->classId());
            Http::withToken($accessToken)
                ->timeout(8)
                ->patch(self::WALLET_OBJECTS_BASE . "/loyaltyClass/{$classIdEncoded}", $this->buildLoyaltyClass($settings));

            $objectIdEncoded = rawurlencode($this->objectId($vehicle));
            $objectPayload = $this->buildLoyaltyObject($vehicle, $settings);

            $res = Http::withToken($accessToken)
                ->timeout(8)
                ->patch(self::WALLET_OBJECTS_BASE . "/loyaltyObject/{$objectIdEncoded}", $objectPayload);

            if ($res->successful() && $pushHeader && $pushBody) {
                Http::withToken($accessToken)
                    ->timeout(8)
                    ->post(self::WALLET_OBJECTS_BASE . "/loyaltyObject/{$objectIdEncoded}/addMessage", [
                        'message' => [
                            'header' => $pushHeader,
                            'body' => $pushBody,
                            'messageType' => 'TEXT_AND_NOTIFY',
                        ],
                    ]);
            }

            return $res->successful();
        } catch (Throwable $e) {
            Log::warning('Google Wallet PATCH failed: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Sync LoyaltyClass (e.g. when geofence coordinates or brand promo changes in Admin Settings).
     */
    public function syncLoyaltyClass(LoyaltySetting $settings): bool
    {
        if (!$this->isConfigured()) {
            return false;
        }

        try {
            $accessToken = $this->fetchAccessToken();
            $classIdEncoded = rawurlencode($this->classId());
            $payload = $this->buildLoyaltyClass($settings);

            $patch = Http::withToken($accessToken)
                ->timeout(8)
                ->patch(self::WALLET_OBJECTS_BASE . "/loyaltyClass/{$classIdEncoded}", $payload);

            if ($patch->status() === 404) {
                $insert = Http::withToken($accessToken)
                    ->timeout(8)
                    ->post(self::WALLET_OBJECTS_BASE . '/loyaltyClass', $payload);

                return $insert->successful();
            }

            return $patch->successful();
        } catch (Throwable $e) {
            Log::warning('Google Wallet LoyaltyClass sync failed: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * @return array{client_email: string, private_key: string}
     */
    private function readServiceAccount(): array
    {
        $path = (string) config('wallet.google.service_account_json');
        $raw = file_get_contents($path);
        if ($raw === false) {
            throw new RuntimeException('Unable to read Google Wallet service account JSON file.');
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded) || empty($decoded['client_email']) || empty($decoded['private_key'])) {
            throw new RuntimeException('Invalid Google Wallet service account JSON format.');
        }

        return [
            'client_email' => (string) $decoded['client_email'],
            'private_key' => (string) $decoded['private_key'],
        ];
    }

    private function fetchAccessToken(): string
    {
        $credentials = $this->readServiceAccount();
        $now = time();

        $assertion = $this->signJwt([
            'iss' => $credentials['client_email'],
            'scope' => 'https://www.googleapis.com/auth/wallet_object.issuer',
            'aud' => self::OAUTH_TOKEN_URL,
            'iat' => $now,
            'exp' => $now + 3600,
        ], $credentials['private_key']);

        $res = Http::asForm()->timeout(8)->post(self::OAUTH_TOKEN_URL, [
            'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            'assertion' => $assertion,
        ]);

        if (!$res->successful() || !$res->json('access_token')) {
            throw new RuntimeException('Google OAuth token exchange failed: ' . $res->body());
        }

        return (string) $res->json('access_token');
    }

    private function signJwt(array $claims, string $privateKeyPem): string
    {
        $header = ['alg' => 'RS256', 'typ' => 'JWT'];
        $segments = [
            $this->base64UrlEncode(json_encode($header, JSON_THROW_ON_ERROR)),
            $this->base64UrlEncode(json_encode($claims, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)),
        ];

        $signingInput = implode('.', $segments);
        $signature = '';

        if (!openssl_sign($signingInput, $signature, $privateKeyPem, OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('Failed signing Google Wallet RS256 JWT.');
        }

        $segments[] = $this->base64UrlEncode($signature);

        return implode('.', $segments);
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
