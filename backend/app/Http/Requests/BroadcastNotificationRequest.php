<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class BroadcastNotificationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'vehicle_ids' => ['required', 'array', 'min:1', 'max:500'],
            'vehicle_ids.*' => ['integer', 'exists:vehicles,id'],
            'title' => ['required', 'string', 'min:2', 'max:160'],
            'body' => ['required', 'string', 'min:4', 'max:600'],
        ];
    }
}
