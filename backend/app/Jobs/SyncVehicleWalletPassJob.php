<?php

namespace App\Jobs;

use App\Models\Vehicle;
use App\Services\Wallet\WalletPassSyncService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class SyncVehicleWalletPassJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 2;

    public function __construct(
        public readonly int $vehicleId,
        public readonly ?string $pushHeader = null,
        public readonly ?string $pushBody = null,
    ) {}

    public function handle(WalletPassSyncService $walletSync): void
    {
        $vehicle = Vehicle::query()->find($this->vehicleId);
        if (!$vehicle) {
            return;
        }

        $walletSync->syncNow($vehicle, $this->pushHeader, $this->pushBody);
    }
}
