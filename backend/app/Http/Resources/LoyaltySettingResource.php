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
            'inactivity_days' => $this->inactivity_days,
            'inactivity_message_template' => $this->inactivity_message_template,
            'active_promo_title' => $this->active_promo_title,
            'active_promo_description' => $this->active_promo_description,
            'is_promo_active' => $this->is_promo_active,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
