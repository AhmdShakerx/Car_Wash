<?php

namespace App\Notifications\Channels;

use App\Models\PushSubscription;
use App\Models\Vehicle;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Throwable;

class WebPushChannel implements NotificationChannelInterface
{
    public function name(): string
    {
        return 'web_push';
    }

    public function send(Vehicle $vehicle, string $title, string $body, array $data = []): NotificationDeliveryResult
    {
        $subscriptions = $vehicle->pushSubscriptions()->get();

        if ($subscriptions->isEmpty()) {
            return NotificationDeliveryResult::noSubscription();
        }

        $publicKey = (string) config('webpush.vapid.public_key');
        $privateKey = (string) config('webpush.vapid.private_key');
        $subject = (string) config('webpush.vapid.subject');

        if ($publicKey === '' || $privateKey === '') {
            return NotificationDeliveryResult::failed('VAPID keys are not configured in .env.');
        }

        try {
            $webPush = new WebPush([
                'VAPID' => [
                    'subject' => $subject,
                    'publicKey' => $publicKey,
                    'privateKey' => $privateKey,
                ],
            ], [
                'TTL' => (int) config('webpush.ttl', 86400),
            ]);

            $cardUrl = rtrim((string) config('webpush.frontend_url'), '/') . '/c/' . $vehicle->qr_token;

            $payload = json_encode([
                'title' => $title,
                'body' => $body,
                'url' => $data['url'] ?? $cardUrl,
                'tag' => $data['tag'] ?? ('carwash-' . ($data['type'] ?? 'general') . '-' . $vehicle->id),
                'type' => $data['type'] ?? 'general',
                'vehicle_id' => $vehicle->id,
                'timestamp' => now()->timestamp,
            ], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);

            /** @var array<string, PushSubscription> $byEndpoint */
            $byEndpoint = [];

            foreach ($subscriptions as $sub) {
                $byEndpoint[$sub->endpoint] = $sub;
                $webPush->queueNotification(
                    Subscription::create([
                        'endpoint' => $sub->endpoint,
                        'publicKey' => $sub->p256dh_key,
                        'authToken' => $sub->auth_token,
                        'contentEncoding' => 'aes128gcm',
                    ]),
                    $payload
                );
            }

            $sentCount = 0;
            $errors = [];

            foreach ($webPush->flush() as $report) {
                $endpoint = $report->getRequest()->getUri()->__toString();

                if ($report->isSuccess()) {
                    $sentCount++;
                    continue;
                }

                // Prune expired / unsubscribed endpoints (404 / 410) automatically
                if ($report->isSubscriptionExpired() && isset($byEndpoint[$endpoint])) {
                    $byEndpoint[$endpoint]->delete();
                }

                $errors[] = $report->getReason();
            }

            if ($sentCount > 0) {
                return NotificationDeliveryResult::sent($sentCount);
            }

            return NotificationDeliveryResult::failed(
                implode(' | ', array_slice(array_unique($errors), 0, 3)) ?: 'Push delivery failed.'
            );
        } catch (Throwable $e) {
            return NotificationDeliveryResult::failed($e->getMessage());
        }
    }
}
