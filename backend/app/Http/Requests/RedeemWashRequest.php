<?php

namespace App\Http\Requests;

use App\Enums\WashType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RedeemWashRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'wash_type' => ['sometimes', 'string', Rule::in(WashType::values())],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
