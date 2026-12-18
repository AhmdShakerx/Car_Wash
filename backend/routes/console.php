<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('loyalty:check-inactive')
    ->dailyAt('11:00')
    ->timezone(config('app.timezone', 'Africa/Cairo'))
    ->withoutOverlapping()
    ->onOneServer();
