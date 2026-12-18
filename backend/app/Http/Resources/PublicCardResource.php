<?php

namespace App\Http\Resources;

use App\Enums\WashType;
use App\Models\LoyaltySetting;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Vehicle */
class PublicCardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $settings = LoyaltySetting::current();
        $washEnum = $this->last_wash_type ? WashType::tryFrom($this->last_wash_type) : null;
        $remaining = max(0, $settings->paid_washes_required - $this->current_stamps);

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
                'remaining_for_free' => $this->free_washes_available > 0 ? 0 : $remaining,
                'is_one_wash_away' => $this->isOneWashAway($settings->paid_washes_required),
            ],
            'last_wash' => $this->last_wash_at ? [
                'at' => $this->last_wash_at->toIso8601String(),
                'type' => $this->last_wash_type,
                'type_label' => $washEnum?->labelAr(),
                'days_ago' => $this->daysSinceLastWash(),
            ] : null,
            'promo' => $settings->is_promo_active && $settings->active_promo_title ? [
                'title' => $settings->active_promo_title,
                'description' => $settings->active_promo_description,
            ] : null,
            'push' => [
                'vapid_public_key' => (string) config('webpush.vapid.public_key'),
                'has_active_subscription' => $this->pushSubscriptions()->exists(),
            ],
        ];
    }
}
