<?php

namespace App\Http\Resources;

use App\Enums\WashType;
use App\Models\LoyaltySetting;
use App\Services\LoyaltyService;
use App\Services\NotificationService;
use App\Services\Wallet\WalletPassSyncService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Vehicle */
class PublicCardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $settings = LoyaltySetting::current();
        $washEnum = $this->last_wash_type ? WashType::tryFrom($this->last_wash_type) : null;
        $remaining = $this->remainingWashesForFree($settings->paid_washes_required);
        $isVip = $this->isVip($settings->vip_washes_threshold);

        /** @var LoyaltyService $loyaltyService */
        $loyaltyService = app(LoyaltyService::class);
        /** @var WalletPassSyncService $walletSync */
        $walletSync = app(WalletPassSyncService::class);
        /** @var NotificationService $notificationService */
        $notificationService = app(NotificationService::class);

        $latestWashes = $this->washes()->limit(8)->get();
        $latestWash = $latestWashes->first();

        $siblings = $this->siblingVehicles()->map(function ($other) use ($settings) {
            return [
                'qr_token' => $other->qr_token,
                'car_model' => $other->car_model,
                'plate_number' => $other->plate_number,
                'current_stamps' => $other->current_stamps,
                'paid_washes_required' => $settings->paid_washes_required,
                'free_washes_available' => $other->free_washes_available,
                'total_washes' => $other->total_washes,
                'is_vip' => $other->isVip($settings->vip_washes_threshold),
            ];
        });

        $offPeakPromo = null;
        if ($settings->off_peak_enabled) {
            $offPeakPromo = [
                'is_active_now' => $settings->isOffPeakNow(),
                'title' => $settings->off_peak_title ?: 'عرض الأوقات الهادئة',
                'days' => $settings->off_peak_days ?? [],
                'start_time' => $settings->off_peak_start_time,
                'end_time' => $settings->off_peak_end_time,
                'bonus_type' => $settings->off_peak_bonus_type,
                'bonus_value' => $settings->off_peak_bonus_value,
            ];
        }

        return [
            'qr_token' => $this->qr_token,
            'owner_name' => $this->owner_name,
            'car_model' => $this->car_model,
            'plate_number' => $this->plate_number,
            'loyalty' => [
                'current_stamps' => $this->current_stamps,
                'paid_washes_required' => $settings->paid_washes_required,
                'free_washes_granted' => $settings->free_washes_granted,
                'free_washes_available' => $this->free_washes_available,
                'total_washes' => $this->total_washes,
                'total_free_washes_redeemed' => $this->total_free_washes_redeemed,
                'remaining_for_free' => $remaining,
                'is_one_wash_away' => $this->isOneWashAway($settings->paid_washes_required),
                'is_vip' => $isVip,
                'vip_tier_label' => $settings->vip_tier_label ?: 'VIP Gold',
                'vip_washes_threshold' => $settings->vip_washes_threshold ?: 10,
                'vip_perk_description' => $settings->vip_perk_description,
            ],
            'last_wash' => $this->last_wash_at ? [
                'at' => $this->last_wash_at->toIso8601String(),
                'type' => $this->last_wash_type,
                'type_label' => $washEnum?->labelAr(),
                'days_ago' => $this->daysSinceLastWash(),
            ] : null,
            'latest_receipt' => $latestWash ? $loyaltyService->formatReceipt($latestWash, $this->resource, $settings) : null,
            'wash_history' => $latestWashes->map(fn ($w) => $loyaltyService->formatReceipt($w, $this->resource, $settings))->values(),
            'linked_vehicles' => $siblings,
            'promo' => $settings->is_promo_active && $settings->active_promo_title ? [
                'title' => $settings->active_promo_title,
                'description' => $settings->active_promo_description,
            ] : null,
            'off_peak' => $offPeakPromo,
            'wallet' => $walletSync->statusForVehicle($this->resource),
            'geofence' => [
                'enabled' => (bool) $settings->geofence_enabled && $settings->hasValidCoordinates(),
                'latitude' => $settings->carwash_latitude,
                'longitude' => $settings->carwash_longitude,
                'radius_meters' => $settings->geofence_radius_meters ?? 100,
                'cooldown_days' => $settings->geofence_cooldown_days ?? 7,
                'message_ar' => $notificationService->renderTemplate(
                    $settings->geofence_message_ar ?: LoyaltySetting::DEFAULT_GEOFENCE_MESSAGE_AR,
                    $this->resource,
                    $settings
                ),
                'message_en' => $notificationService->renderTemplate(
                    $settings->geofence_message_en ?: LoyaltySetting::DEFAULT_GEOFENCE_MESSAGE_EN,
                    $this->resource,
                    $settings
                ),
            ],
            'push' => [
                'vapid_public_key' => (string) config('webpush.vapid.public_key'),
                'has_active_subscription' => $this->pushSubscriptions()->exists(),
            ],
        ];
    }
}
