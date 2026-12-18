<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateLoyaltySettingsRequest;
use App\Http\Resources\LoyaltySettingResource;
use App\Models\LoyaltySetting;
use App\Services\LoyaltyService;

class SettingsController extends Controller
{
    public function __construct(
        private readonly LoyaltyService $loyalty,
    ) {}

    public function show(): LoyaltySettingResource
    {
        return new LoyaltySettingResource(LoyaltySetting::current());
    }

    public function update(UpdateLoyaltySettingsRequest $request): LoyaltySettingResource
    {
        $settings = $this->loyalty->updateSettings($request->validated());

        return new LoyaltySettingResource($settings);
    }
}
