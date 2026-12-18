<?php

namespace App\Enums;

enum WashType: string
{
    case Exterior = 'exterior';
    case Interior = 'interior';
    case Full = 'full';
    case Steam = 'steam';

    public function labelAr(): string
    {
        return match ($this) {
            self::Exterior => 'غسيل خارجي',
            self::Interior => 'تنظيف داخلي',
            self::Full => 'غسيل شامل',
            self::Steam => 'غسيل بالبخار',
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
