<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LoyaltySetting extends Model
{
    public const DEFAULT_INACTIVITY_TEMPLATE = 'إزيك يا {customer_name}، عربيتك ({car_model}) محتاجة تاخد دش علشان تفوق!';

    protected $fillable = [
        'paid_washes_required',
        'free_washes_granted',
        'inactivity_days',
        'inactivity_message_template',
        'active_promo_title',
        'active_promo_description',
        'is_promo_active',
    ];

    protected function casts(): array
    {
        return [
            'paid_washes_required' => 'integer',
            'free_washes_granted' => 'integer',
            'inactivity_days' => 'integer',
            'is_promo_active' => 'boolean',
        ];
    }

    public static function current(): self
    {
        return self::query()->firstOrCreate(
            ['id' => 1],
            [
                'paid_washes_required' => 4,
                'free_washes_granted' => 1,
                'inactivity_days' => 21,
                'inactivity_message_template' => self::DEFAULT_INACTIVITY_TEMPLATE,
                'active_promo_title' => null,
                'active_promo_description' => null,
                'is_promo_active' => false,
            ]
        );
    }
}
