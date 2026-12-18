<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoyaltyEngagementEvent;
use App\Models\Vehicle;
use App\Models\WalletPassRegistration;
use App\Services\Wallet\AppleWalletService;
use App\Services\Wallet\GoogleWalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Log;

class WalletPassController extends Controller
{
    public function __construct(
        private readonly AppleWalletService $apple,
        private readonly GoogleWalletService $google,
    ) {}

    /**
     * GET /api/card/{qr_token}/wallet/apple
     * Download signed .pkpass file directly for iOS Safari / Apple Wallet.
     */
    public function downloadApplePass(string $qr_token): Response|JsonResponse
    {
        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();

        if (!$this->apple->isConfigured()) {
            return response()->json([
                'configured' => false,
                'message' => 'شهادة Apple Wallet (.p12) غير مفعلة على الخادم بعد. راجع دليل WALLET_SETUP.md لتفعيلها.',
            ], 503);
        }

        $pkpassBinary = $this->apple->generatePkpass($vehicle);

        $vehicle->update(['apple_wallet_added_at' => now()]);

        LoyaltyEngagementEvent::query()->create([
            'vehicle_id' => $vehicle->id,
            'event_type' => LoyaltyEngagementEvent::EVENT_APPLE_WALLET_ADDED,
            'source' => 'apple_wallet',
            'created_at' => now(),
        ]);

        $filename = 'carwash-loyalty-' . $vehicle->id . '.pkpass';

        return response($pkpassBinary, 200, [
            'Content-Type' => 'application/vnd.apple.pkpass',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Cache-Control' => 'no-store, no-cache, must-revalidate',
            'Last-Modified' => gmdate('D, d M Y H:i:s') . ' GMT',
        ]);
    }

    /**
     * POST /api/card/{qr_token}/wallet/google
     * Generate signed Google Wallet Loyalty Save URL (RS256 JWT).
     */
    public function createGoogleSaveLink(string $qr_token): JsonResponse
    {
        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();

        if (!$this->google->isConfigured()) {
            return response()->json([
                'configured' => false,
                'message' => 'حساب خدمة Google Wallet غير مفعل على الخادم بعد. راجع دليل WALLET_SETUP.md لتفعيله.',
            ], 503);
        }

        $saveUrl = $this->google->generateSaveUrl($vehicle);

        $vehicle->update(['google_wallet_added_at' => now()]);

        LoyaltyEngagementEvent::query()->create([
            'vehicle_id' => $vehicle->id,
            'event_type' => LoyaltyEngagementEvent::EVENT_GOOGLE_WALLET_ADDED,
            'source' => 'google_wallet',
            'created_at' => now(),
        ]);

        return response()->json([
            'configured' => true,
            'save_url' => $saveUrl,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Apple PassKit Web Service Specification Endpoints (/api/wallet/apple/v1/...)
    |--------------------------------------------------------------------------
    */

    /**
     * POST /api/wallet/apple/v1/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}/{serialNumber}
     */
    public function registerAppleDevice(
        Request $request,
        string $deviceLibraryIdentifier,
        string $passTypeIdentifier,
        string $serialNumber
    ): Response {
        $vehicle = $this->authorizeApplePassRequest($request, $serialNumber);
        if (!$vehicle) {
            return response('', 401);
        }

        $pushToken = (string) $request->input('pushToken', '');

        $existing = WalletPassRegistration::query()
            ->where('device_library_identifier', $deviceLibraryIdentifier)
            ->where('pass_type_identifier', $passTypeIdentifier)
            ->where('serial_number', $serialNumber)
            ->first();

        if ($existing) {
            $existing->update([
                'push_token' => $pushToken,
                'vehicle_id' => $vehicle->id,
            ]);
            return response('', 200);
        }

        WalletPassRegistration::query()->create([
            'vehicle_id' => $vehicle->id,
            'platform' => 'apple',
            'device_library_identifier' => $deviceLibraryIdentifier,
            'push_token' => $pushToken,
            'pass_type_identifier' => $passTypeIdentifier,
            'serial_number' => $serialNumber,
        ]);

        if (!$vehicle->apple_wallet_added_at) {
            $vehicle->update(['apple_wallet_added_at' => now()]);
        }

        return response('', 201);
    }

    /**
     * GET /api/wallet/apple/v1/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}?passesUpdatedSince=...
     */
    public function listUpdatedSerials(
        Request $request,
        string $deviceLibraryIdentifier,
        string $passTypeIdentifier
    ): Response|JsonResponse {
        $query = WalletPassRegistration::query()
            ->with('vehicle:id,qr_token,updated_at')
            ->where('device_library_identifier', $deviceLibraryIdentifier)
            ->where('pass_type_identifier', $passTypeIdentifier);

        $registrations = $query->get();
        if ($registrations->isEmpty()) {
            return response('', 204);
        }

        $sinceParam = $request->query('passesUpdatedSince');
        $since = $sinceParam ? Carbon::parse((string) $sinceParam) : null;

        $serials = [];
        $latestTimestamp = null;

        foreach ($registrations as $reg) {
            $vehicleUpdatedAt = $reg->vehicle?->updated_at;
            if (!$vehicleUpdatedAt) {
                continue;
            }

            if (!$since || $vehicleUpdatedAt->gt($since)) {
                $serials[] = $reg->serial_number;
                if (!$latestTimestamp || $vehicleUpdatedAt->gt($latestTimestamp)) {
                    $latestTimestamp = $vehicleUpdatedAt;
                }
            }
        }

        if (empty($serials)) {
            return response('', 204);
        }

        return response()->json([
            'lastUpdated' => ($latestTimestamp ?? now())->toIso8601String(),
            'serialNumbers' => array_values(array_unique($serials)),
        ]);
    }

    /**
     * GET /api/wallet/apple/v1/passes/{passTypeIdentifier}/{serialNumber}
     */
    public function getLatestApplePass(
        Request $request,
        string $passTypeIdentifier,
        string $serialNumber
    ): Response {
        $vehicle = $this->authorizeApplePassRequest($request, $serialNumber);
        if (!$vehicle) {
            return response('', 401);
        }

        if (!$this->apple->isConfigured()) {
            return response('', 503);
        }

        if ($ifModifiedSince = $request->header('If-Modified-Since')) {
            try {
                $since = Carbon::parse($ifModifiedSince);
                if ($vehicle->updated_at && $vehicle->updated_at->lte($since)) {
                    return response('', 304);
                }
            } catch (\Throwable) {
                // Ignore malformed header and return fresh pass
            }
        }

        $pkpassBinary = $this->apple->generatePkpass($vehicle);

        return response($pkpassBinary, 200, [
            'Content-Type' => 'application/vnd.apple.pkpass',
            'Last-Modified' => ($vehicle->updated_at ?? now())->toRfc7231String(),
        ]);
    }

    /**
     * DELETE /api/wallet/apple/v1/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}/{serialNumber}
     */
    public function unregisterAppleDevice(
        Request $request,
        string $deviceLibraryIdentifier,
        string $passTypeIdentifier,
        string $serialNumber
    ): Response {
        $vehicle = $this->authorizeApplePassRequest($request, $serialNumber);
        if (!$vehicle) {
            return response('', 401);
        }

        WalletPassRegistration::query()
            ->where('device_library_identifier', $deviceLibraryIdentifier)
            ->where('pass_type_identifier', $passTypeIdentifier)
            ->where('serial_number', $serialNumber)
            ->delete();

        return response('', 200);
    }

    /**
     * POST /api/wallet/apple/v1/log
     */
    public function logAppleErrors(Request $request): Response
    {
        $logs = $request->input('logs', []);
        if (!empty($logs)) {
            Log::info('Apple Wallet Device Logs', ['logs' => $logs]);
        }

        return response('', 200);
    }

    private function authorizeApplePassRequest(Request $request, string $serialNumber): ?Vehicle
    {
        $authHeader = (string) $request->header('Authorization', '');
        if (!str_starts_with($authHeader, 'ApplePass ')) {
            return null;
        }

        $providedToken = trim(substr($authHeader, strlen('ApplePass ')));
        if ($providedToken === '') {
            return null;
        }

        $vehicle = Vehicle::query()->where('qr_token', $serialNumber)->first();
        if (!$vehicle || !$vehicle->wallet_auth_token) {
            return null;
        }

        return hash_equals($vehicle->wallet_auth_token, $providedToken) ? $vehicle : null;
    }
}
