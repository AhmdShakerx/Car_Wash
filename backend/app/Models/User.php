<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'staff_pin',
    ];

    protected $hidden = [
        'password',
        'staff_pin',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
        ];
    }

    public function verifyStaffPin(string $pin): bool
    {
        if (empty($this->staff_pin)) {
            return false;
        }

        return Hash::check($pin, $this->staff_pin);
    }
}
