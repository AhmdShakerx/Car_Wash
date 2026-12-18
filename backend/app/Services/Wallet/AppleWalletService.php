<?php

namespace App\Services\Wallet;

use App\Enums\WashType;
use App\Models\LoyaltySetting;
use App\Models\Vehicle;
use App\Models\WalletPassRegistration;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;
use ZipArchive;

class AppleWalletService
{
    public function isConfigured(): bool
    {
        if (!config('wallet.apple.enabled')) {
            return false;
        }

        $passTypeId = (string) config('wallet.apple.pass_type_id');
        $teamId = (string) config('wallet.apple.team_id');
        $p12Path = (string) config('wallet.apple.cert_p12_path');
        $wwdrPath = (string) config('wallet.apple.wwdr_cert_path');

        return $passTypeId !== ''
            && $teamId !== ''
            && is_file($p12Path)
            && is_readable($p12Path)
            && is_file($wwdrPath)
            && is_readable($wwdrPath)
            && extension_loaded('openssl')
            && class_exists(ZipArchive::class);
    }

    /**
     * Build and PKCS#7-sign a valid .pkpass binary archive for a vehicle.
     */
    public function generatePkpass(Vehicle $vehicle): string
    {
        if (!$this->isConfigured()) {
            throw new RuntimeException('Apple Wallet credentials (.p12 / WWDR / Pass Type ID) are not configured yet.');
        }

        $settings = LoyaltySetting::current();
        $passJson = json_encode(
            $this->buildPassPayload($vehicle, $settings),
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR
        );

        $tmpDir = storage_path('app/wallet_tmp/apple_' . $vehicle->id . '_' . bin2hex(random_bytes(6)));
        File::ensureDirectoryExists($tmpDir);

        try {
            $files = [
                'pass.json' => $passJson,
                'icon.png' => $this->generateSolidBrandIconPng(29, 29),
                'icon@2x.png' => $this->generateSolidBrandIconPng(58, 58),
                'icon@3x.png' => $this->generateSolidBrandIconPng(87, 87),
                'logo.png' => $this->generateSolidBrandIconPng(160, 50),
                'logo@2x.png' => $this->generateSolidBrandIconPng(320, 100),
            ];

            // Localized strings (Arabic & English) for geofence relevance & labels
            $arLprojDir = $tmpDir . DIRECTORY_SEPARATOR . 'ar.lproj';
            $enLprojDir = $tmpDir . DIRECTORY_SEPARATOR . 'en.lproj';
            File::ensureDirectoryExists($arLprojDir);
            File::ensureDirectoryExists($enLprojDir);

            $arMsg = $this->renderProximityText($settings->geofence_message_ar ?: LoyaltySetting::DEFAULT_GEOFENCE_MESSAGE_AR, $vehicle, $settings);
            $enMsg = $this->renderProximityText($settings->geofence_message_en ?: LoyaltySetting::DEFAULT_GEOFENCE_MESSAGE_EN, $vehicle, $settings);

            $arStrings = sprintf("\"NEARBY_WASH_MSG\" = \"%s\";\n", addcslashes($arMsg, "\"\\\n\r"));
            $enStrings = sprintf("\"NEARBY_WASH_MSG\" = \"%s\";\n", addcslashes($enMsg, "\"\\\n\r"));

            $files['ar.lproj/pass.strings'] = $arStrings;
            $files['en.lproj/pass.strings'] = $enStrings;

            $manifest = [];
            foreach ($files as $relativePath => $binaryContent) {
                $fullPath = $tmpDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relativePath);
                File::ensureDirectoryExists(dirname($fullPath));
                file_put_contents($fullPath, $binaryContent);
                $manifest[$relativePath] = sha1($binaryContent);
            }

            $manifestJson = json_encode($manifest, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
            $manifestPath = $tmpDir . DIRECTORY_SEPARATOR . 'manifest.json';
            file_put_contents($manifestPath, $manifestJson);

            $signaturePath = $tmpDir . DIRECTORY_SEPARATOR . 'signature';
            $this->signManifest($manifestPath, $signaturePath, $tmpDir);

            $zipPath = $tmpDir . DIRECTORY_SEPARATOR . 'pass.pkpass';
            $zip = new ZipArchive();
            if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                throw new RuntimeException('Unable to create .pkpass ZIP archive.');
            }

            foreach (array_keys($files) as $relativePath) {
                $fullPath = $tmpDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relativePath);
                $zip->addFile($fullPath, $relativePath);
            }
            $zip->addFile($manifestPath, 'manifest.json');
            $zip->addFile($signaturePath, 'signature');
            $zip->close();

            $pkpassBinary = file_get_contents($zipPath);
            if ($pkpassBinary === false) {
                throw new RuntimeException('Failed reading generated .pkpass file.');
            }

            return $pkpassBinary;
        } finally {
            File::deleteDirectory($tmpDir);
        }
    }

    /**
     * Build the Apple Wallet PassKit JSON structure including embedded ~100m geofence locations.
     */
    public function buildPassPayload(Vehicle $vehicle, LoyaltySetting $settings): array
    {
        $authToken = $vehicle->ensureWalletAuthToken();
        $passTypeId = (string) config('wallet.apple.pass_type_id');
        $teamId = (string) config('wallet.apple.team_id');
        $orgName = (string) config('wallet.apple.organization_name', 'Dana Car Wash');
        $webServiceUrl = rtrim((string) config('wallet.apple.web_service_url'), '/') . '/api/wallet/apple';
        $frontendUrl = rtrim((string) config('webpush.frontend_url', 'https://carwash-azure.vercel.app'), '/');
        $cardUrl = $frontendUrl . '/c/' . $vehicle->qr_token;

        $isVip = $vehicle->isVip($settings->vip_washes_threshold);
        $tierLabel = $isVip ? ($settings->vip_tier_label ?: 'VIP Gold') : 'عضو ولاء';
        $remaining = $vehicle->remainingWashesForFree($settings->paid_washes_required);

        $balanceValue = $vehicle->free_washes_available > 0
            ? "🎁 جاهزة ({$vehicle->free_washes_available})"
            : "{$vehicle->current_stamps} / {$settings->paid_washes_required}";

        $washEnum = $vehicle->last_wash_type ? WashType::tryFrom($vehicle->last_wash_type) : null;
        $lastWashText = $vehicle->last_wash_at
            ? $vehicle->last_wash_at->format('Y-m-d') . ($washEnum ? ' · ' . $washEnum->labelAr() : '')
            : 'لم تسجل بعد';

        $promoTitle = null;
        if ($settings->is_promo_active && $settings->active_promo_title) {
            $promoTitle = $settings->active_promo_title;
        } elseif ($settings->isOffPeakNow() && $settings->off_peak_title) {
            $promoTitle = $settings->off_peak_title;
        }

        $secondaryFields = [
            [
                'key' => 'car_model',
                'label' => 'السيارة',
                'value' => $vehicle->car_model . ($vehicle->plate_number ? " ({$vehicle->plate_number})" : ''),
            ],
            [
                'key' => 'remaining',
                'label' => 'المتبقي للمجانية',
                'value' => $vehicle->free_washes_available > 0 ? 'غسلة مجانية متاحة الآن!' : "{$remaining} غسلات",
                'changeMessage' => 'تحديث طوابع الولاء: %@',
            ],
        ];

        $auxiliaryFields = [
            [
                'key' => 'owner_name',
                'label' => 'العميل',
                'value' => $vehicle->owner_name,
            ],
            [
                'key' => 'tier_status',
                'label' => 'الفئة',
                'value' => $tierLabel . " ({$vehicle->total_washes} غسلة)",
            ],
        ];

        if ($promoTitle) {
            $auxiliaryFields[] = [
                'key' => 'active_offer',
                'label' => 'عرض حالي',
                'value' => $promoTitle,
                'changeMessage' => 'عرض جديد من المغسلة: %@',
            ];
        }

        $payload = [
            'formatVersion' => 1,
            'passTypeIdentifier' => $passTypeId,
            'serialNumber' => $vehicle->qr_token,
            'teamIdentifier' => $teamId,
            'organizationName' => $orgName,
            'description' => 'بطاقة الولاء الرقمية - ' . $orgName,
            'logoText' => (string) config('wallet.brand.name_ar', 'مغسلة دانا'),
            'backgroundColor' => 'rgb(31, 78, 95)',
            'foregroundColor' => 'rgb(252, 251, 249)',
            'labelColor' => 'rgb(235, 242, 244)',
            'webServiceURL' => $webServiceUrl,
            'authenticationToken' => $authToken,
            'barcodes' => [
                [
                    'format' => 'PKBarcodeFormatQR',
                    'message' => $cardUrl,
                    'messageEncoding' => 'iso-8859-1',
                    'altText' => $vehicle->plate_number ?: $vehicle->car_model,
                ],
            ],
            'barcode' => [
                'format' => 'PKBarcodeFormatQR',
                'message' => $cardUrl,
                'messageEncoding' => 'iso-8859-1',
                'altText' => $vehicle->plate_number ?: $vehicle->car_model,
            ],
            'storeCard' => [
                'headerFields' => [
                    [
                        'key' => 'tier',
                        'label' => 'الحالة',
                        'value' => $isVip ? '★ VIP' : 'ACTIVE',
                    ],
                ],
                'primaryFields' => [
                    [
                        'key' => 'stamps_balance',
                        'label' => 'رصيد الطوابع',
                        'value' => $balanceValue,
                        'changeMessage' => 'تم تحديث رصيد غسلاتك إلى %@',
                    ],
                ],
                'secondaryFields' => $secondaryFields,
                'auxiliaryFields' => $auxiliaryFields,
                'backFields' => [
                    [
                        'key' => 'last_wash',
                        'label' => 'آخر غسلة',
                        'value' => $lastWashText,
                    ],
                    [
                        'key' => 'card_link',
                        'label' => 'رابط البطاقة الرقمية والإشعارات',
                        'value' => $cardUrl,
                    ],
                    [
                        'key' => 'loyalty_rule',
                        'label' => 'نظام المكافآت',
                        'value' => "احصل على {$settings->free_washes_granted} غسلة مجانية بعد كل {$settings->paid_washes_required} غسلات مدفوعة.",
                    ],
                ],
            ],
        ];

        // Native iOS Lock-Screen Geofence Proximity Alert (~100m default, configurable maxDistance)
        if ($settings->geofence_enabled && $settings->hasValidCoordinates()) {
            $payload['maxDistance'] = max(50, min(1000, (int) $settings->geofence_radius_meters));
            $payload['locations'] = [
                [
                    'latitude' => (float) $settings->carwash_latitude,
                    'longitude' => (float) $settings->carwash_longitude,
                    'relevantText' => 'NEARBY_WASH_MSG',
                ],
            ];
        }

        return $payload;
    }

    /**
     * Push silent APNs HTTP/2 update notifications to all registered iOS devices for a vehicle
     * so Apple Wallet immediately fetches the updated .pkpass in the background.
     */
    public function pushPassUpdateToDevices(Vehicle $vehicle): int
    {
        if (!$this->isConfigured()) {
            return 0;
        }

        $registrations = WalletPassRegistration::query()
            ->where('vehicle_id', $vehicle->id)
            ->where('platform', 'apple')
            ->whereNotNull('push_token')
            ->get();

        if ($registrations->isEmpty() || !function_exists('curl_init')) {
            return 0;
        }

        $p12Path = (string) config('wallet.apple.cert_p12_path');
        $p12Password = (string) config('wallet.apple.cert_password');
        $passTypeId = (string) config('wallet.apple.pass_type_id');
        $isProduction = (bool) config('wallet.apple.apns_production', true);
        $apnsHost = $isProduction
            ? 'https://api.push.apple.com'
            : 'https://api.sandbox.push.apple.com';

        $p12Bytes = @file_get_contents($p12Path);
        $certs = [];
        if ($p12Bytes === false || !openssl_pkcs12_read($p12Bytes, $certs, $p12Password)) {
            Log::warning('Apple Wallet APNs push skipped: unable to read .p12 certificate.');
            return 0;
        }

        $pemTemp = tempnam(sys_get_temp_dir(), 'apns_pem_');
        if ($pemTemp === false) {
            return 0;
        }

        file_put_contents($pemTemp, ($certs['cert'] ?? '') . "\n" . ($certs['pkey'] ?? ''));

        $pushed = 0;
        try {
            foreach ($registrations as $reg) {
                $url = "{$apnsHost}/3/device/{$reg->push_token}";
                $ch = curl_init($url);
                if ($ch === false) {
                    continue;
                }

                $httpVersion = defined('CURL_HTTP_VERSION_2_0') ? CURL_HTTP_VERSION_2_0 : 3;

                curl_setopt_array($ch, [
                    CURLOPT_HTTP_VERSION => $httpVersion,
                    CURLOPT_POST => true,
                    CURLOPT_POSTFIELDS => '{}',
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_SSLCERT => $pemTemp,
                    CURLOPT_TIMEOUT => 8,
                    CURLOPT_HTTPHEADER => [
                        'apns-topic: ' . $passTypeId,
                        'apns-push-type: background',
                        'apns-priority: 5',
                        'content-type: application/json',
                    ],
                ]);

                curl_exec($ch);
                $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);

                if ($status === 200) {
                    $pushed++;
                    $reg->update(['last_pushed_at' => now()]);
                } elseif (in_array($status, [400, 410], true)) {
                    // Invalid or unregistered APNs token
                    $reg->delete();
                }
            }
        } catch (Throwable $e) {
            Log::warning('Apple Wallet APNs push error: ' . $e->getMessage());
        } finally {
            @unlink($pemTemp);
        }

        return $pushed;
    }

    private function signManifest(string $manifestPath, string $signaturePath, string $tmpDir): void
    {
        $p12Path = (string) config('wallet.apple.cert_p12_path');
        $p12Password = (string) config('wallet.apple.cert_password');
        $wwdrPath = (string) config('wallet.apple.wwdr_cert_path');

        $p12Content = file_get_contents($p12Path);
        if ($p12Content === false) {
            throw new RuntimeException('Cannot read Apple Pass .p12 file.');
        }

        $certs = [];
        if (!openssl_pkcs12_read($p12Content, $certs, $p12Password)) {
            throw new RuntimeException('Invalid Apple Pass .p12 certificate or password.');
        }

        $certPemPath = $tmpDir . DIRECTORY_SEPARATOR . 'cert.pem';
        $keyPemPath = $tmpDir . DIRECTORY_SEPARATOR . 'key.pem';
        $smimePath = $tmpDir . DIRECTORY_SEPARATOR . 'signature.smime';

        file_put_contents($certPemPath, $certs['cert']);
        file_put_contents($keyPemPath, $certs['pkey']);

        $signed = openssl_pkcs7_sign(
            $manifestPath,
            $smimePath,
            'file://' . $certPemPath,
            ['file://' . $keyPemPath, $p12Password],
            [],
            PKCS7_BINARY | PKCS7_DETACHED,
            $wwdrPath
        );

        if (!$signed) {
            throw new RuntimeException('OpenSSL PKCS#7 signing failed for Apple Wallet pass.');
        }

        $smime = file_get_contents($smimePath);
        if ($smime === false) {
            throw new RuntimeException('Failed reading signed S/MIME output.');
        }

        // Convert S/MIME PKCS#7 output to raw DER binary required by PassKit
        $parts = explode("\n\n", str_replace("\r\n", "\n", $smime));
        $base64Body = '';
        foreach ($parts as $part) {
            if (str_contains($part, 'Content-Disposition: attachment') || str_contains($part, 'application/x-pkcs7-signature')) {
                $lines = explode("\n", trim($part));
                $b64Lines = array_filter($lines, static fn (string $line): bool => !str_contains($line, ':') && !str_starts_with($line, '--'));
                $base64Body = implode('', $b64Lines);
                break;
            }
        }

        if ($base64Body === '') {
            // Fallback parser between MIME boundaries
            if (preg_match('/base64\s+([A-Za-z0-9+\/=\s]+?)\s+--/s', $smime, $matches)) {
                $base64Body = preg_replace('/\s+/', '', $matches[1]) ?? '';
            }
        }

        $der = base64_decode($base64Body, true);
        if ($der === false || strlen($der) < 64) {
            throw new RuntimeException('Failed extracting DER signature for .pkpass.');
        }

        file_put_contents($signaturePath, $der);
    }

    private function renderProximityText(string $template, Vehicle $vehicle, LoyaltySetting $settings): string
    {
        $remaining = $vehicle->remainingWashesForFree($settings->paid_washes_required);

        return str_replace(
            ['{customer_name}', '{car_model}', '{plate_number}', '{washes_remaining}'],
            [$vehicle->owner_name, $vehicle->car_model, $vehicle->plate_number ?? '', (string) $remaining],
            $template
        );
    }

    /**
     * Generate a clean valid PNG icon in pure PHP (zero GD requirement via zlib PNG chunks)
     * in brand color #1F4E5F so passes always pass Apple's strict icon validation even without custom assets.
     */
    private function generateSolidBrandIconPng(int $width, int $height): string
    {
        if (function_exists('imagecreatetruecolor')) {
            $im = imagecreatetruecolor($width, $height);
            $bg = imagecolorallocate($im, 31, 78, 95); // #1F4E5F
            $accent = imagecolorallocate($im, 252, 251, 249); // #FCFBF9
            imagefilledrectangle($im, 0, 0, $width, $height, $bg);
            $pad = max(3, (int) round(min($width, $height) * 0.24));
            imagefilledellipse($im, (int) ($width / 2), (int) ($height / 2), min($width, $height) - $pad, min($width, $height) - $pad, $accent);
            ob_start();
            imagepng($im);
            $png = (string) ob_get_clean();
            imagedestroy($im);
            if ($png !== '') {
                return $png;
            }
        }

        // Pure PHP PNG fallback (RGB #1F4E5F) without requiring ext-gd
        $rawRows = '';
        $pixel = "\x1F\x4E\x5F";
        $row = "\x00" . str_repeat($pixel, $width);
        for ($y = 0; $y < $height; $y++) {
            $rawRows .= $row;
        }

        $ihdr = pack('NNCCCCC', $width, $height, 8, 2, 0, 0, 0);
        $idat = gzcompress($rawRows, 6);

        $chunk = static fn (string $type, string $data): string =>
            pack('N', strlen($data)) . $type . $data . pack('N', crc32($type . $data));

        return "\x89PNG\r\n\x1a\n"
            . $chunk('IHDR', $ihdr)
            . $chunk('IDAT', $idat ?: '')
            . $chunk('IEND', '');
    }
}
