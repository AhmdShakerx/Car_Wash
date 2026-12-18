<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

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
            'inactivity_days' => ['required', 'integer', 'min:3', 'max:365'],
            'inactivity_message_template' => ['required', 'string', 'min:10', 'max:500'],
            'active_promo_title' => ['nullable', 'string', 'max:160'],
            'active_promo_description' => ['nullable', 'string', 'max:600'],
            'is_promo_active' => ['required', 'boolean'],
        ];
    }
}
