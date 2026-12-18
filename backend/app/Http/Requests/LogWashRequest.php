<?php

namespace App\Http\Requests;

use App\Enums\WashType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class LogWashRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'wash_type' => ['required', 'string', Rule::in(WashType::values())],
            'notes' => ['nullable', 'string', 'max:500'],
            'force_duplicate' => ['sometimes', 'boolean'],
        ];
    }
}
