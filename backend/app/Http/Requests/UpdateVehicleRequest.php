<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateVehicleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'owner_name' => ['sometimes', 'required', 'string', 'max:120'],
            'owner_phone' => ['sometimes', 'required', 'string', 'max:32'],
            'car_model' => ['sometimes', 'required', 'string', 'max:120'],
            'plate_number' => ['nullable', 'string', 'max:40'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
