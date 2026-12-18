<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\LoyaltySetting */
class LoyaltySettingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'paid_washes_required' => $this->paid_washes_required,
            'free_washes_granted' => $this->free_washes_granted,
            'vip_washes_threshold' => $this->vip_washes_threshold ?? 10,
            'vip_tier_label' => $this->vip_tier_label ?? 'VIP Gold',
            'vip_perk_description' => $this->vip_perk_description,

            'inactivity_days' => $this->inactivity_days,
            'inactivity_message_template' => $this->inactivity_message_template,
            'inactivity_stage2_enabled' => (bool) ($this->inactivity_stage2_enabled ?? true),
            'inactivity_stage2_days' => $this->inactivity_stage2_days ?? 35,
            'inactivity_stage2_message_template' => $this->inactivity_stage2_message_template,
            'inactivity_cooldown_days' => $this->inactivity_cooldown_days ?? 14,

            'active_promo_title' => $this->active_promo_title,
            'active_promo_description' => $this->active_promo_description,
            'is_promo_active' => $this->is_promo_active,

            'off_peak_enabled' => (bool) ($this->off_peak_enabled ?? false),
            'off_peak_title' => $this->off_peak_title,
            'off_peak_days' => $this->off_peak_days ?? [0, 1, 2, 3],
            'off_peak_start_time' => $this->off_peak_start_time ?? '09:00',
            'off_peak_end_time' => $this->off_peak_end_time ?? '13:00',
            'off_peak_bonus_type' => $this->off_peak_bonus_type ?? 'extra_stamp',
            'off_peak_bonus_value' => $this->off_peak_bonus_value ?? 1,
            'is_off_peak_now' => $this->isOffPeakNow(),

            'geofence_enabled' => (bool) ($this->geofence_enabled ?? true),
            'carwash_latitude' => $this->carwash_latitude,
            'carwash_longitude' => $this->carwash_longitude,
            'geofence_radius_meters' => $this->geofence_radius_meters ?? 100,
            'geofence_cooldown_days' => $this->geofence_cooldown_days ?? 7,
            'geofence_message_ar' => $this->geofence_message_ar,
            'geofence_message_en' => $this->geofence_message_en,

            'wallet_configured' => [
                'apple' => app(\App\Services\Wallet\AppleWalletService::class)->isConfigured(),
                'google' => app(\App\Services\Wallet\GoogleWalletService::class)->isConfigured(),
            ],

            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
