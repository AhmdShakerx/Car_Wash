<?php

use App\Http\Controllers\Api\AdminAuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PublicCardController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\VehicleController;
use App\Http\Controllers\Api\WalletPassController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public Customer Card Routes (No login required, rate-limited)
|--------------------------------------------------------------------------
*/
Route::prefix('card')->middleware('throttle:public-card')->group(function () {
    Route::get('/{qr_token}', [PublicCardController::class, 'show']);
    Route::post('/{qr_token}/subscribe', [PublicCardController::class, 'subscribe']);
    Route::post('/{qr_token}/proximity-check', [PublicCardController::class, 'checkProximity']);
    Route::post('/{qr_token}/redeem-pin', [PublicCardController::class, 'redeemWithPin'])
        ->middleware('throttle:pin-redeem');

    // Native Apple Wallet (.pkpass) & Google Wallet (JWT Save Link) Actions
    Route::get('/{qr_token}/wallet/apple', [WalletPassController::class, 'downloadApplePass']);
    Route::post('/{qr_token}/wallet/google', [WalletPassController::class, 'createGoogleSaveLink']);
});

/*
|--------------------------------------------------------------------------
| Apple Wallet PassKit Web Service Callbacks (Device Registration & Live Updates)
|--------------------------------------------------------------------------
*/
Route::prefix('wallet/apple/v1')->group(function () {
    Route::post(
        '/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}/{serialNumber}',
        [WalletPassController::class, 'registerAppleDevice']
    );
    Route::get(
        '/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}',
        [WalletPassController::class, 'listUpdatedSerials']
    );
    Route::get(
        '/passes/{passTypeIdentifier}/{serialNumber}',
        [WalletPassController::class, 'getLatestApplePass']
    );
    Route::delete(
        '/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}/{serialNumber}',
        [WalletPassController::class, 'unregisterAppleDevice']
    );
    Route::post('/log', [WalletPassController::class, 'logAppleErrors']);
});

/*
|--------------------------------------------------------------------------
| Admin Authentication
|--------------------------------------------------------------------------
*/
Route::post('/admin/login', [AdminAuthController::class, 'login'])->middleware('throttle:15,1');

/*
|--------------------------------------------------------------------------
| Protected Admin Routes (Sanctum)
|--------------------------------------------------------------------------
*/
Route::prefix('admin')->middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AdminAuthController::class, 'logout']);
    Route::get('/me', [AdminAuthController::class, 'me']);

    // Dashboard KPIs & Retention/Proximity Analytics
    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);
    Route::get('/analytics', [DashboardController::class, 'analytics']);

    // Fast Cashier QR / Plate Lookup + Vehicles & Wash Actions
    Route::get('/vehicles/scan/{token}', [VehicleController::class, 'fastLookup']);
    Route::get('/vehicles', [VehicleController::class, 'index']);
    Route::post('/vehicles', [VehicleController::class, 'store']);
    Route::get('/vehicles/{vehicle}', [VehicleController::class, 'show']);
    Route::put('/vehicles/{vehicle}', [VehicleController::class, 'update']);
    Route::delete('/vehicles/{vehicle}', [VehicleController::class, 'destroy']);

    Route::post('/vehicles/{vehicle}/wash', [VehicleController::class, 'logWash']);
    Route::post('/vehicles/{vehicle}/redeem', [VehicleController::class, 'redeemFreeWash']);
    Route::post('/vehicles/{vehicle}/car-ready', [VehicleController::class, 'notifyCarReady']);

    // Dynamic Loyalty Settings, Geofence, Multi-Stage Inactivity & Off-Peak Promos
    Route::get('/settings', [SettingsController::class, 'show']);
    Route::put('/settings', [SettingsController::class, 'update']);

    // Manual Broadcasts & Delivery Logs
    Route::post('/notifications/broadcast', [NotificationController::class, 'broadcast']);
    Route::get('/notifications/logs', [NotificationController::class, 'logs']);
});
