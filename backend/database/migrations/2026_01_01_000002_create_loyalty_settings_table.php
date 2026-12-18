<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loyalty_settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedTinyInteger('paid_washes_required')->default(4);
            $table->unsignedTinyInteger('free_washes_granted')->default(1);
            $table->unsignedSmallInteger('inactivity_days')->default(21);
            $table->text('inactivity_message_template');
            $table->string('active_promo_title', 160)->nullable();
            $table->text('active_promo_description')->nullable();
            $table->boolean('is_promo_active')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loyalty_settings');
    }
};
