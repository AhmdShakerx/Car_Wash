<?php

namespace App\Http\Controllers\Api;

use App\Enums\WashType;
use App\Http\Controllers\Controller;
use App\Http\Requests\RedeemPinRequest;
use App\Http\Requests\StorePushSubscriptionRequest;
use App\Http\Resources\PublicCardResource;
use App\Models\LoyaltyEngagementEvent;
use App\Models\LoyaltySetting;
use App\Models\NotificationLog;
use App\Models\PushSubscription;
use App\Models\Vehicle;
use App\Services\LoyaltyService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class PublicCardController extends Controller
{
    public function __construct(
        private readonly LoyaltyService $loyalty,
        private readonly NotificationService $notifications,
    ) {}

    public function show(Request $request, string $qr_token): PublicCardResource
    {
        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();

        // Track card view or click-through from proximity notification
        if ($request->query('from') === 'proximity') {
            LoyaltyEngagementEvent::query()->create([
                'vehicle_id' => $vehicle->id,
                'event_type' => LoyaltyEngagementEvent::EVENT_PROXIMITY_CLICKED,
                'source' => 'pwa',
                'created_at' => now(),
            ]);
        }

        return new PublicCardResource($vehicle);
    }

    public function subscribe(StorePushSubscriptionRequest $request, string $qr_token): JsonResponse
    {
        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();
        $endpoint = $request->string('endpoint')->toString();
        $endpointHash = hash('sha256', $endpoint);

        PushSubscription::query()->updateOrCreate(
            ['endpoint_hash' => $endpointHash],
            [
                'vehicle_id' => $vehicle->id,
                'endpoint' => $endpoint,
                'p256dh_key' => $request->input('keys.p256dh'),
                'auth_token' => $request->input('keys.auth'),
                'user_agent' => substr((string) $request->userAgent(), 0, 512),
            ]
        );

        return response()->json([
            'message' => 'تم تفعيل الإشعارات بنجاح.',
            'subscribed' => true,
        ]);
    }

    /**
     * POST /api/card/{qr_token}/proximity-check
     * Evaluates customer GPS coordinates against the Car Wash geofence (~100m default)
     * with admin-configured cooldown window to prevent notification fatigue.
     */
    public function checkProximity(Request $request, string $qr_token): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'lang' => ['nullable', 'string', 'in:ar,en'],
        ]);

        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();
        $settings = LoyaltySetting::current();

        if (!$settings->geofence_enabled || !$settings->hasValidCoordinates()) {
            return response()->json([
                'in_range' => false,
                'triggered' => false,
                'reason' => 'geofence_disabled',
            ]);
        }

        $distance = $this->loyalty->calculateDistanceMeters(
            (float) $validated['latitude'],
            (float) $validated['longitude'],
            (float) $settings->carwash_latitude,
            (float) $settings->carwash_longitude
        );

        $radius = max(30, (int) ($settings->geofence_radius_meters ?: 100));

        if ($distance > $radius) {
            return response()->json([
                'in_range' => false,
                'triggered' => false,
                'distance_meters' => $distance,
                'radius_meters' => $radius,
            ]);
        }

        $cooldownDays = max(1, (int) ($settings->geofence_cooldown_days ?: 7));
        $onCooldown = $vehicle->last_proximity_notified_at
            && $vehicle->last_proximity_notified_at->gt(now()->subDays($cooldownDays));

        // Also skip if customer already washed their car today
        if ($onCooldown || $vehicle->hasWashLoggedToday()) {
            return response()->json([
                'in_range' => true,
                'triggered' => false,
                'reason' => $onCooldown ? 'cooldown_active' : 'washed_today',
                'distance_meters' => $distance,
                'radius_meters' => $radius,
            ]);
        }

        $lang = $validated['lang'] ?? 'ar';
        $title = $lang === 'en'
            ? 'Close by! Your car deserves a wash'
            : 'أنت قريب من المغسلة! عربيتك تستاهل غسلة';

        $bodyTemplate = $lang === 'en'
            ? ($settings->geofence_message_en ?: LoyaltySetting::DEFAULT_GEOFENCE_MESSAGE_EN)
            : ($settings->geofence_message_ar ?: LoyaltySetting::DEFAULT_GEOFENCE_MESSAGE_AR);

        $resolvedBody = $this->notifications->renderTemplate($bodyTemplate, $vehicle, $settings);

        $vehicle->update(['last_proximity_notified_at' => now()]);

        LoyaltyEngagementEvent::query()->create([
            'vehicle_id' => $vehicle->id,
            'event_type' => LoyaltyEngagementEvent::EVENT_PROXIMITY_TRIGGERED,
            'source' => 'pwa',
            'distance_meters' => $distance,
            'meta' => ['lang' => $lang],
            'created_at' => now(),
        ]);

        // Deliver Web Push notification if subscribed (and return payload so active PWA shows local notification too)
        $this->notifications->queueForVehicle(
            vehicle: $vehicle,
            type: NotificationLog::TYPE_PROXIMITY,
            title: $title,
            bodyTemplate: $bodyTemplate,
            sendNow: true,
        );

        return response()->json([
            'in_range' => true,
            'triggered' => true,
            'distance_meters' => $distance,
            'radius_meters' => $radius,
            'notification' => [
                'title' => $title,
                'body' => $resolvedBody,
                'url' => '/c/' . $vehicle->qr_token . '?from=proximity',
            ],
        ]);
    }

    public function redeemWithPin(RedeemPinRequest $request, string $qr_token): JsonResponse
    {
        $vehicle = Vehicle::query()->where('qr_token', $qr_token)->firstOrFail();
        $staffUser = $this->loyalty->findStaffByPin($request->string('pin')->toString());

        if (!$staffUser) {
            throw ValidationException::withMessages([
                'pin' => ['رمز الموظف غير صحيح.'],
            ]);
        }

        $washType = WashType::from($request->string('wash_type', WashType::Full->value)->toString());

        $result = $this->loyalty->redeemFreeWash(
            vehicle: $vehicle,
            washType: $washType,
            actor: $staffUser,
            notes: 'استبدال غسلة مجانية عبر رمز الموظف من بطاقة العميل',
        );

        return response()->json([
            'message' => 'تم تأكيد استبدال الغسلة المجانية بنجاح.',
            'receipt' => $this->loyalty->formatReceipt($result['wash'], $result['vehicle']),
            'card' => new PublicCardResource($result['vehicle']),
        ]);
    }
}
