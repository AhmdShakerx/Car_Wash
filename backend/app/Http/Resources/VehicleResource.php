<?php

namespace App\Http\Resources;

use App\Enums\WashType;
use App\Models\LoyaltySetting;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Vehicle */
class VehicleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $settings = LoyaltySetting::current();
        $washEnum = $this->last_wash_type ? WashType::tryFrom($this->last_wash_type) : null;

        return [
            'id' => $this->id,
            'qr_token' => $this->qr_token,
            'owner_name' => $this->owner_name,
            'owner_phone' => $this->owner_phone,
            'car_model' => $this->car_model,
            'plate_number' => $this->plate_number,
            'notes' => $this->notes,
            'current_stamps' => $this->current_stamps,
            'paid_washes_required' => $settings->paid_washes_required,
            'total_washes' => $this->total_washes,
            'free_washes_available' => $this->free_washes_available,
            'total_free_washes_redeemed' => $this->total_free_washes_redeemed,
            'last_wash_at' => $this->last_wash_at?->toIso8601String(),
            'last_wash_type' => $this->last_wash_type,
            'last_wash_type_label' => $washEnum?->labelAr(),
            'days_since_last_wash' => $this->daysSinceLastWash(),
            'is_inactive' => $this->isInactive($settings->inactivity_days),
            'is_near_free' => $this->isOneWashAway($settings->paid_washes_required),
            'has_push_subscription' => (bool) ($this->push_subscriptions_count ?? $this->pushSubscriptions()->exists()),
            'last_inactivity_notified_at' => $this->last_inactivity_notified_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
