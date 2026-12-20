export type PushEnvironment =
  | 'ios_in_app'
  | 'ios_safari'
  | 'ios_pwa'
  | 'web_supported'
  | 'unsupported';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const hasPushManager =
    'PushManager' in window ||
    (typeof ServiceWorkerRegistration !== 'undefined' &&
      'pushManager' in ServiceWorkerRegistration.prototype);
  return 'serviceWorker' in navigator && 'Notification' in window && hasPushManager;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const classicIos =
    /iPad|iPhone|iPod/i.test(ua) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;
  const ipadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return classicIos || ipadOs;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches)
  );
}

export function detectPushEnvironment(): PushEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'web_supported';
  }

  const ua = navigator.userAgent || '';
  const ios = isIosDevice();
  const standalone = isStandalonePwa();

  if (ios) {
    if (standalone) {
      return isPushSupported() ? 'ios_pwa' : 'ios_safari';
    }

    // Detect WhatsApp, Facebook, Instagram, Gemini/Google App, TikTok, Snapchat, Line, X/Twitter,
    // or non-Safari iOS browsers (Chrome/Firefox/Edge/Opera on iOS cannot add Safari Web Push PWAs cleanly).
    const isInAppWebView =
      /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|MicroMessenger|Snapchat|Twitter|LinkedInApp|TikTok|GSA\/|GoogleApp|Gemini|CriOS|FxiOS|EdgiOS|OPiOS|WebView/i.test(
        ua
      ) || !/Safari/i.test(ua);

    return isInAppWebView ? 'ios_in_app' : 'ios_safari';
  }

  return isPushSupported() ? 'web_supported' : 'unsupported';
}

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
}

export async function subscribeBrowserToPush(vapidPublicKey: string): Promise<{
  endpoint: string;
  keys: { p256dh: string; auth: string };
}> {
  if (!isPushSupported()) {
    throw new Error('المتصفح الحالي لا يدعم إشعارات الويب.');
  }
  if (!vapidPublicKey) {
    throw new Error('مفتاح VAPID غير مضبوط على الخادم بعد.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('تم رفض إذن الإشعارات. يمكنك تفعيله من إعدادات المتصفح.');
  }

  const registration = (await registerServiceWorker()) || (await navigator.serviceWorker.ready);
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('تعذّر استخراج بيانات اشتراك الإشعارات من المتصفح.');
  }

  return {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
  };
}

export async function sendLocalTestNotification(carModel?: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const title = 'إشعار تجريبي — بطاقة الغسيل ✓';
  const body = carModel
    ? `الإشعارات تعمل بنجاح! سيصلك تنبيه فوري فور جاهزية ${carModel}.`
    : 'الإشعارات تعمل بنجاح! سيصلك تنبيه فوري فور جاهزية سيارتك.';

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icon.svg',
          badge: '/icons/badge-monochrome.png',
          dir: 'rtl',
          lang: 'ar',
          tag: 'carwash-test-notification',
        });
        return true;
      }
    }
    new Notification(title, { body, icon: '/icon.svg', dir: 'rtl', lang: 'ar' });
    return true;
  } catch {
    return false;
  }
}
