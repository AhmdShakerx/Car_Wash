<?php

namespace App\Services\Wallet;

use App\Jobs\SyncVehicleWalletPassJob;
use App\Models\LoyaltySetting;
use App\Models\Vehicle;
use Illuminate\Support\Collection;

class WalletPassSyncService
{
    public function __construct(
        private readonly AppleWalletService $apple,
        private readonly GoogleWalletService $google,
    ) {}

    public function statusForVehicle(Vehicle $vehicle): array
    {
        $appleConfigured = $this->apple->isConfigured();
        $googleConfigured = $this->google->isConfigured();

        $appUrl = rtrim((string) config('app.url', 'http://localhost:8000'), '/');

        return [
            'apple' => [
                'enabled' => (bool) config('wallet.apple.enabled'),
                'configured' => $appleConfigured,
                'pass_url' => "{$appUrl}/api/card/{$vehicle->qr_token}/wallet/apple",
                'added_at' => $vehicle->apple_wallet_added_at?->toIso8601String(),
            ],
            'google' => [
                'enabled' => (bool) config('wallet.google.enabled'),
                'configured' => $googleConfigured,
                'save_endpoint' => "{$appUrl}/api/card/{$vehicle->qr_token}/wallet/google",
                'added_at' => $vehicle->google_wallet_added_at?->toIso8601String(),
            ],
        ];
    }

    /**
     * Queue or run immediate background sync to Apple Wallet (APNs) & Google Wallet (REST PATCH)
     * whenever a wash is logged, a free wash is redeemed, or an admin offer changes.
     */
    public function dispatchPassSync(Vehicle $vehicle, ?string $pushHeader = null, ?string $pushBody = null): void
    {
        if (!$this->apple->isConfigured() && !$this->google->isConfigured()) {
            return;
        }

        $hasWalletInstall = $vehicle->apple_wallet_added_at !== null
            || $vehicle->google_wallet_added_at !== null
            || $vehicle->walletRegistrations()->exists();

        if (!$hasWalletInstall) {
            return;
        }

        SyncVehicleWalletPassJob::dispatch($vehicle->id, $pushHeader, $pushBody);
    }

    /**
     * When Admin updates geofence coordinates, loyalty rules, or promo banners,
     * push updates to all active Apple & Google Wallet passes.
     */
    public function syncAllActivePassesOnSettingsChange(LoyaltySetting $settings, ?string $promoHeader = null, ?string $promoBody = null): void
    {
        if ($this->google->isConfigured()) {
            $this->google->syncLoyaltyClass($settings);
        }

        if (!$this->apple->isConfigured() && !$this->google->isConfigured()) {
            return;
        }

        Vehicle::query()
            ->where(function ($q) {
                $q->whereNotNull('apple_wallet_added_at')
                    ->orWhereNotNull('google_wallet_added_at')
                    ->orWhereHas('walletRegistrations');
            })
            ->select(['id', 'qr_token', 'apple_wallet_added_at', 'google_wallet_added_at'])
            ->chunkById(100, function (Collection $vehicles) use ($promoHeader, $promoBody) {
                foreach ($vehicles as $vehicle) {
                    SyncVehicleWalletPassJob::dispatch($vehicle->id, $promoHeader, $promoBody);
                }
            });
    }

    public function syncNow(Vehicle $vehicle, ?string $pushHeader = null, ?string $pushBody = null): void
    {
        // Touch updated_at so Apple PassKit serialNumbers?passesUpdatedSince detects the new pass version
        $vehicle->touch();

        if ($this->apple->isConfigured()) {
            $this->apple->pushPassUpdateToDevices($vehicle);
        }

        if ($this->google->isConfigured() && $vehicle->google_wallet_added_at !== null) {
            $this->google->patchVehicleObject($vehicle, $pushHeader, $pushBody);
        }
    }
}
