<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Extend loyalty_settings with geofence, multi-stage inactivity, VIP tier & off-peak promo rules
        Schema::table('loyalty_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('loyalty_settings', 'geofence_enabled')) {
                $table->boolean('geofence_enabled')->default(true)->after('is_promo_active');
                $table->decimal('carwash_latitude', 10, 7)->nullable()->after('geofence_enabled');
                $table->decimal('carwash_longitude', 10, 7)->nullable()->after('carwash_latitude');
                $table->unsignedSmallInteger('geofence_radius_meters')->default(100)->after('carwash_longitude');
                $table->unsignedSmallInteger('geofence_cooldown_days')->default(7)->after('geofence_radius_meters');
                $table->string('geofence_message_ar', 300)
                    ->default('قريب من المغسلة! عربيتك تستاهل غسلة سريعة النهاردة — باقي لك {washes_remaining} غسلات على المجانية.')
                    ->after('geofence_cooldown_days');
                $table->string('geofence_message_en', 300)
                    ->default('Close by! Your car deserves a wash')
                    ->after('geofence_message_ar');

                // Multi-stage inactivity notifications (Stage 2 stronger offer, e.g. Day 35)
                $table->boolean('inactivity_stage2_enabled')->default(true)->after('inactivity_message_template');
                $table->unsignedSmallInteger('inactivity_stage2_days')->default(35)->after('inactivity_stage2_enabled');
                $table->text('inactivity_stage2_message_template')->nullable()->after('inactivity_stage2_days');
                $table->unsignedSmallInteger('inactivity_cooldown_days')->default(14)->after('inactivity_stage2_message_template');

                // VIP Tier Rule
                $table->unsignedSmallInteger('vip_washes_threshold')->default(10)->after('free_washes_granted');
                $table->string('vip_tier_label', 60)->default('VIP Gold')->after('vip_washes_threshold');
                $table->string('vip_perk_description', 255)->nullable()->after('vip_tier_label');

                // Off-Peak Promo Rules
                $table->boolean('off_peak_enabled')->default(false)->after('is_promo_active');
                $table->string('off_peak_title', 160)->nullable()->after('off_peak_enabled');
                $table->json('off_peak_days')->nullable()->after('off_peak_title'); // [0..6] (0=Sun)
                $table->string('off_peak_start_time', 5)->default('09:00')->after('off_peak_days');
                $table->string('off_peak_end_time', 5)->default('13:00')->after('off_peak_start_time');
                $table->enum('off_peak_bonus_type', ['extra_stamp', 'discount_percent'])->default('extra_stamp')->after('off_peak_end_time');
                $table->unsignedSmallInteger('off_peak_bonus_value')->default(1)->after('off_peak_bonus_type');
            }
        });

        // Seed sensible default stage 2 template on existing row if null
        DB::table('loyalty_settings')
            ->whereNull('inactivity_stage2_message_template')
            ->update([
                'inactivity_stage2_message_template' => 'وحشتنا يا {customer_name}! بقالك أكتر من {days_absent} يوم مازرتناش — ارجع النهاردة بعربيتك ({car_model}) وخد معطر هدية مع الغسلة!',
            ]);

        // 2. Extend vehicles with wallet auth token, proximity cooldown, stage-2 inactivity & wallet install timestamps
        Schema::table('vehicles', function (Blueprint $table) {
            if (!Schema::hasColumn('vehicles', 'wallet_auth_token')) {
                $table->string('wallet_auth_token', 64)->nullable()->unique()->after('qr_token');
                $table->timestamp('last_stage2_inactivity_notified_at')->nullable()->after('last_inactivity_notified_at');
                $table->timestamp('last_proximity_notified_at')->nullable()->index()->after('last_stage2_inactivity_notified_at');
                $table->timestamp('apple_wallet_added_at')->nullable()->after('last_proximity_notified_at');
                $table->timestamp('google_wallet_added_at')->nullable()->after('apple_wallet_added_at');
            }
        });

        // Backfill wallet_auth_token for existing vehicles safely
        $vehiclesWithoutWalletToken = DB::table('vehicles')->whereNull('wallet_auth_token')->pluck('id');
        foreach ($vehiclesWithoutWalletToken as $vehicleId) {
            DB::table('vehicles')
                ->where('id', $vehicleId)
                ->update(['wallet_auth_token' => bin2hex(random_bytes(24))]);
        }

        // 3. Extend washes with receipt metadata (stamps awarded, off-peak bonus, discount, receipt code)
        Schema::table('washes', function (Blueprint $table) {
            if (!Schema::hasColumn('washes', 'receipt_number')) {
                $table->string('receipt_number', 32)->nullable()->unique()->after('id');
                $table->unsignedTinyInteger('stamps_awarded')->default(1)->after('is_free');
                $table->boolean('is_off_peak_bonus')->default(false)->after('stamps_awarded');
                $table->unsignedTinyInteger('discount_percent')->default(0)->after('is_off_peak_bonus');
            }
        });

        // 4. Safely widen notification_logs.type from strict ENUM to VARCHAR(40) so 'proximity' & 'inactivity_stage2' work on MySQL & PostgreSQL
        $driver = Schema::getConnection()->getDriverName();
        if ($driver === 'mysql') {
            DB::statement("ALTER TABLE `notification_logs` MODIFY `type` VARCHAR(40) NOT NULL");
        } elseif ($driver === 'pgsql') {
            DB::statement("ALTER TABLE notification_logs ALTER COLUMN type TYPE VARCHAR(40)");
        }

        // 5. Apple Wallet Device Registrations (PassKit Web Service specification)
        if (!Schema::hasTable('wallet_pass_registrations')) {
            Schema::create('wallet_pass_registrations', function (Blueprint $table) {
                $table->id();
                $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
                $table->string('platform', 20)->default('apple'); // apple | google
                $table->string('device_library_identifier', 128)->index();
                $table->string('push_token', 255)->nullable();
                $table->string('pass_type_identifier', 160);
                $table->string('serial_number', 64)->index();
                $table->timestamp('last_pushed_at')->nullable();
                $table->timestamps();

                $table->unique(
                    ['device_library_identifier', 'pass_type_identifier', 'serial_number'],
                    'wallet_device_pass_unique'
                );
            });
        }

        // 6. Proximity & Alert Engagement Events (for Admin Analytics)
        if (!Schema::hasTable('loyalty_engagement_events')) {
            Schema::create('loyalty_engagement_events', function (Blueprint $table) {
                $table->id();
                $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
                $table->string('event_type', 40)->index(); // proximity_triggered, proximity_clicked, apple_wallet_added, google_wallet_added, card_viewed
                $table->string('source', 32)->default('pwa'); // pwa, apple_wallet, google_wallet
                $table->decimal('distance_meters', 8, 2)->nullable();
                $table->json('meta')->nullable();
                $table->timestamp('created_at')->useCurrent()->index();

                $table->index(['vehicle_id', 'event_type', 'created_at'], 'engagement_vehicle_event_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('loyalty_engagement_events');
        Schema::dropIfExists('wallet_pass_registrations');
    }
};
