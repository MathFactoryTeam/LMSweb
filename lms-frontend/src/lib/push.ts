import { api } from "./api";

/**
 * 이 기기의 휴대폰 알림 상태
 * - install: 아이폰 Safari 탭. 홈 화면에 추가해야 알림을 켤 수 있다
 * - unsupported: 알림을 지원하지 않는 브라우저 (iOS 16.4 미만 포함)
 * - denied: 사용자가 알림을 막아 둠. 기기 설정에서 풀어야 한다
 */
export type PushState = "install" | "unsupported" | "denied" | "off" | "on";

const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
const isHomeScreenApp = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!isSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** 화면을 열 때 부른다. 서비스 워커도 미리 등록해 두어, 버튼을 눌렀을 때 바로 권한을 물을 수 있게 한다 */
export async function getPushState(): Promise<PushState> {
  if (isIos() && !isHomeScreenApp()) return "install";
  if (!isSupported()) return "unsupported";
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  if (Notification.permission === "denied") return "denied";
  const subscription = await currentSubscription();
  if (!subscription || Notification.permission !== "granted") return "off";
  const { registered } = await api<{ registered: boolean }>("/push/devices/status", {
    method: "POST",
    body: { endpoint: subscription.endpoint },
  });
  return registered ? "on" : "off";
}

/** 버튼을 누른 직후에 불러야 한다. 권한을 묻기 전에 다른 일을 기다리면 아이폰이 막는다 */
export async function enablePush(publicKey: string): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const registration = await navigator.serviceWorker.ready;
  // 예전 등록이 남아 있으면 지우고 새로 등록한다 (껐다 켜면 항상 고쳐지도록)
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodeBase64Url(publicKey),
  });
  const { keys } = subscription.toJSON();
  try {
    await api("/push/devices", {
      method: "POST",
      body: { endpoint: subscription.endpoint, p256dh: keys?.p256dh, auth: keys?.auth },
    });
  } catch (e) {
    await subscription.unsubscribe();
    throw e;
  }
  return "on";
}

/** 이 기기의 알림을 끈다. 서버에서 먼저 지워야 로그아웃한 기기로 알림이 가지 않는다 */
export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  try {
    await api("/push/devices/remove", { method: "POST", body: { endpoint: subscription.endpoint } });
  } finally {
    await subscription.unsubscribe();
  }
}

export async function sendTestPush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) throw new Error("no subscription");
  await api("/push/devices/test", { method: "POST", body: { endpoint: subscription.endpoint } });
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
