<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLoyaltySettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'paid_washes_required' => ['required', 'integer', 'min:1', 'max:20'],
            'free_washes_granted' => ['required', 'integer', 'min:1', 'max:5'],
            'vip_washes_threshold' => ['sometimes', 'integer', 'min:3', 'max:500'],
            'vip_tier_label' => ['sometimes', 'string', 'max:60'],
            'vip_perk_description' => ['nullable', 'string', 'max:255'],

            // Configurable Multi-Stage Inactivity Alerts
            'inactivity_days' => ['required', 'integer', 'min:1', 'max:365'],
            'inactivity_message_template' => ['required', 'string', 'min:10', 'max:500'],
            'inactivity_stage2_enabled' => ['sometimes', 'boolean'],
            'inactivity_stage2_days' => ['sometimes', 'integer', 'min:2', 'max:730'],
            'inactivity_stage2_message_template' => ['nullable', 'string', 'max:500'],
            'inactivity_cooldown_days' => ['sometimes', 'integer', 'min:1', 'max:180'],

            // Promo Banner
            'active_promo_title' => ['nullable', 'string', 'max:160'],
            'active_promo_description' => ['nullable', 'string', 'max:600'],
            'is_promo_active' => ['required', 'boolean'],

            // Off-Peak Promos
            'off_peak_enabled' => ['sometimes', 'boolean'],
            'off_peak_title' => ['nullable', 'string', 'max:160'],
            'off_peak_days' => ['nullable', 'array'],
            'off_peak_days.*' => ['integer', 'min:0', 'max:6'],
            'off_peak_start_time' => ['sometimes', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'off_peak_end_time' => ['sometimes', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'off_peak_bonus_type' => ['sometimes', Rule::in(['extra_stamp', 'discount_percent'])],
            'off_peak_bonus_value' => ['sometimes', 'integer', 'min:1', 'max:100'],

            // Geofence (~100m default) Proximity Notification Controls
            'geofence_enabled' => ['sometimes', 'boolean'],
            'carwash_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'carwash_longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'geofence_radius_meters' => ['sometimes', 'integer', 'min:30', 'max:2000'],
            'geofence_cooldown_days' => ['sometimes', 'integer', 'min:1', 'max:90'],
            'geofence_message_ar' => ['sometimes', 'string', 'min:5', 'max:300'],
            'geofence_message_en' => ['sometimes', 'string', 'min:5', 'max:300'],
        ];
    }
}
