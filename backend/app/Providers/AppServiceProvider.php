<?php

namespace App\Providers;

use App\Notifications\Channels\NotificationChannelInterface;
use App\Notifications\Channels\WebPushChannel;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Bind default notification channel; swap or decorate here for WhatsApp/SMS/Wallet adapters
        $this->app->bind(NotificationChannelInterface::class, WebPushChannel::class);
    }

    public function boot(): void
    {
        //
    }
}
