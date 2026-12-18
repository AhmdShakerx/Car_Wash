<?php

namespace App\Http\Requests;

use App\Enums\WashType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RedeemPinRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'pin' => ['required', 'digits:4'],
            'wash_type' => ['sometimes', 'string', Rule::in(WashType::values())],
        ];
    }
}
