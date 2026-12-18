<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('qr_token', 64)->unique();
            $table->string('owner_name', 120);
            $table->string('owner_phone', 32)->index();
            $table->string('car_model', 120);
            $table->string('plate_number', 40)->nullable()->index();
            $table->text('notes')->nullable();
            $table->unsignedSmallInteger('current_stamps')->default(0);
            $table->unsignedInteger('total_washes')->default(0);
            $table->unsignedSmallInteger('free_washes_available')->default(0);
            $table->unsignedInteger('total_free_washes_redeemed')->default(0);
            $table->timestamp('last_wash_at')->nullable()->index();
            $table->string('last_wash_type', 32)->nullable();
            $table->timestamp('last_inactivity_notified_at')->nullable()->index();
            $table->timestamps();

            $table->index(['free_washes_available', 'current_stamps'], 'vehicles_loyalty_state_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicles');
    }
};
