import api from '../api/axiosConfig';

// A VAPID public key arrives from the backend as a URL-safe base64
// string; the browser's PushManager.subscribe() wants it as a raw
// Uint8Array instead.
const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
};

export const isPushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const getPushPermission = () => (isPushSupported() ? Notification.permission : 'unsupported');

const registerServiceWorker = async () => {
  const existing = await navigator.serviceWorker.getRegistration('/push-sw.js');
  return existing || navigator.serviceWorker.register('/push-sw.js');
};

// Turns push on for this browser: asks for OS notification permission
// (only if not already decided), subscribes via the Push API, and saves
// the subscription against the signed-in account. Throws on any failure
// so the caller's toast can say exactly why it didn't work.
export const enablePushNotifications = async () => {
  if (!isPushSupported()) {
    throw new Error('Push notifications are not supported in this browser');
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    throw new Error('Notification permission was not granted');
  }

  const { data } = await api.getVapidPublicKey();
  if (!data.public_key) {
    throw new Error('Push is not configured on this deployment yet');
  }

  const registration = await registerServiceWorker();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(data.public_key),
    });
  }

  const json = subscription.toJSON();
  await api.subscribePush({ endpoint: json.endpoint, keys: json.keys });
  return subscription;
};

export const disablePushNotifications = async () => {
  if (!isPushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration('/push-sw.js');
  if (!registration) return;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  await api.unsubscribePush({ endpoint: subscription.endpoint }).catch(() => {});
  await subscription.unsubscribe();
};

// Whether THIS browser already has an active push subscription (not
// just whether permission was granted) - drives whether the bell shows
// "Enable" or "Disable".
export const hasActivePushSubscription = async () => {
  if (!isPushSupported() || Notification.permission !== 'granted') return false;
  const registration = await navigator.serviceWorker.getRegistration('/push-sw.js');
  if (!registration) return false;
  const subscription = await registration.pushManager.getSubscription();
  return Boolean(subscription);
};
