<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Wash extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'vehicle_id',
        'wash_type',
        'is_free',
        'notes',
        'logged_by_user_id',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'is_free' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function loggedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'logged_by_user_id');
    }
}
