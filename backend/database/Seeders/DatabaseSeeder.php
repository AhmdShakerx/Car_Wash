<?php

namespace Database\Seeders;

use App\Enums\WashType;
use App\Models\LoyaltySetting;
use App\Models\NotificationLog;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\Wash;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Default Admin Account (Staff PIN: 1234)
        $admin = User::query()->firstOrCreate(
            ['email' => 'admin@carwash.local'],
            [
                'name' => 'أحمد المدير',
                'password' => Hash::make('password123'),
                'staff_pin' => Hash::make('1234'),
            ]
        );

        // 2. Default Loyalty Settings (4 paid -> 5th free, 21 days inactivity)
        LoyaltySetting::query()->updateOrCreate(
            ['id' => 1],
            [
                'paid_washes_required' => 4,
                'free_washes_granted' => 1,
                'inactivity_days' => 21,
                'inactivity_message_template' => LoyaltySetting::DEFAULT_INACTIVITY_TEMPLATE,
                'active_promo_title' => 'خصم 30% على غسيل البخار',
                'active_promo_description' => 'العرض ساري طوال أيام الأسبوع من 10 صباحاً حتى 4 عصراً.',
                'is_promo_active' => true,
            ]
        );

        // 3. Six realistic Arabic sample vehicles covering every dashboard filter state
        $samples = [
            [
                'qr_token' => 'demo_free_ready_0001_toyota_corolla',
                'owner_name' => 'محمود عبد الرحمن',
                'owner_phone' => '01012345678',
                'car_model' => 'تويوتا كورولا 2022 - فضي',
                'plate_number' => 'س م ر 4821',
                'notes' => 'عميل دائم - يفضل معطر فانيليا',
                'current_stamps' => 4,
                'total_washes' => 8,
                'free_washes_available' => 1,
                'total_free_washes_redeemed' => 1,
                'last_wash_at' => now()->subDays(3),
                'last_wash_type' => WashType::Full->value,
            ],
            [
                'qr_token' => 'demo_near_free_0002_hyundai_tucson',
                'owner_name' => 'كريم السعيد',
                'owner_phone' => '01123456789',
                'car_model' => 'هيونداي توسان 2023 - رمادي',
                'plate_number' => 'أ ب ج 9153',
                'notes' => null,
                'current_stamps' => 3, // 1 wash away from Free!
                'total_washes' => 3,
                'free_washes_available' => 0,
                'total_free_washes_redeemed' => 0,
                'last_wash_at' => now()->subDays(6),
                'last_wash_type' => WashType::Exterior->value,
            ],
            [
                'qr_token' => 'demo_inactive_0003_kia_sportage',
                'owner_name' => 'يوسف المنصوري',
                'owner_phone' => '01234567890',
                'car_model' => 'كيا سبورتاج 2021 - أسود',
                'plate_number' => 'د هـ و 3074',
                'notes' => 'يفضل الغسيل بالبخار للموتور',
                'current_stamps' => 2,
                'total_washes' => 6,
                'free_washes_available' => 0,
                'total_free_washes_redeemed' => 1,
                'last_wash_at' => now()->subDays(28), // Inactive > 21 days
                'last_wash_type' => WashType::Steam->value,
            ],
            [
                'qr_token' => 'demo_inactive_0004_nissan_sunny',
                'owner_name' => 'طارق الشناوي',
                'owner_phone' => '01545678901',
                'car_model' => 'نيسان صني 2020 - أبيض',
                'plate_number' => 'ع ن م 6620',
                'notes' => null,
                'current_stamps' => 1,
                'total_washes' => 1,
                'free_washes_available' => 0,
                'total_free_washes_redeemed' => 0,
                'last_wash_at' => now()->subDays(35), // Inactive > 21 days
                'last_wash_type' => WashType::Exterior->value,
            ],
            [
                'qr_token' => 'demo_active_0005_mg_zs',
                'owner_name' => 'سارة حسام',
                'owner_phone' => '01098765432',
                'car_model' => 'إم جي ZS 2024 - أحمر',
                'plate_number' => 'ق ل م 1149',
                'notes' => 'تنظيف داخلي بعناية لكرسي الأطفال',
                'current_stamps' => 2,
                'total_washes' => 2,
                'free_washes_available' => 0,
                'total_free_washes_redeemed' => 0,
                'last_wash_at' => now()->subHours(4),
                'last_wash_type' => WashType::Interior->value,
            ],
            [
                'qr_token' => 'demo_active_0006_skoda_octavia',
                'owner_name' => 'وليد الجندي',
                'owner_phone' => '01187654321',
                'car_model' => 'سكودا أوكتافيا A8 - كحلي',
                'plate_number' => 'ط ي ر 7782',
                'notes' => null,
                'current_stamps' => 1,
                'total_washes' => 5,
                'free_washes_available' => 0,
                'total_free_washes_redeemed' => 1,
                'last_wash_at' => now()->subDays(2),
                'last_wash_type' => WashType::Full->value,
            ],
        ];

        foreach ($samples as $data) {
            $vehicle = Vehicle::query()->updateOrCreate(
                ['qr_token' => $data['qr_token']],
                $data
            );

            // Seed at least one wash record matching last_wash_at so today's stats work immediately
            if ($vehicle->washes()->count() === 0 && $vehicle->last_wash_at) {
                Wash::query()->create([
                    'vehicle_id' => $vehicle->id,
                    'wash_type' => $vehicle->last_wash_type ?? WashType::Full->value,
                    'is_free' => false,
                    'notes' => 'سجل تجريبي أولي',
                    'logged_by_user_id' => $admin->id,
                    'created_at' => $vehicle->last_wash_at,
                ]);
            }
        }

        // Seed sample notification logs for the history view
        $firstVehicle = Vehicle::query()->where('qr_token', 'demo_free_ready_0001_toyota_corolla')->first();
        $inactiveVehicle = Vehicle::query()->where('qr_token', 'demo_inactive_0003_kia_sportage')->first();

        if ($firstVehicle && NotificationLog::query()->count() === 0) {
            NotificationLog::query()->create([
                'vehicle_id' => $firstVehicle->id,
                'type' => NotificationLog::TYPE_REWARD_UNLOCKED,
                'title' => 'مبروك! غسلتك المجانية جاهزة',
                'body' => 'يا محمود عبد الرحمن، أكملت طوابع الولاء لعربيتك (تويوتا كورولا 2022 - فضي)! غسلتك المجانية جاهزة للاستخدام.',
                'channel' => 'web_push',
                'status' => NotificationLog::STATUS_SENT,
                'sent_at' => now()->subDays(3),
            ]);

            if ($inactiveVehicle) {
                NotificationLog::query()->create([
                    'vehicle_id' => $inactiveVehicle->id,
                    'type' => NotificationLog::TYPE_INACTIVITY,
                    'title' => 'عربيتك واحشتنا!',
                    'body' => 'إزيك يا يوسف المنصوري، عربيتك (كيا سبورتاج 2021 - أسود) محتاجة تاخد دش علشان تفوق!',
                    'channel' => 'web_push',
                    'status' => NotificationLog::STATUS_NO_SUBSCRIPTION,
                    'error_message' => 'العميل لم يفعّل الإشعارات على جهازه بعد.',
                ]);
            }
        }
    }
}
