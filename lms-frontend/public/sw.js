// 휴대폰 알림만 담당하는 서비스 워커. 화면이나 데이터를 저장(캐시)하지 않는다.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// 받은 알림은 반드시 화면에 띄운다. 띄우지 않으면 아이폰이 알림 권한을 거둬 간다.
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    // 내용을 읽지 못해도 아래 기본 문구로 띄운다
  }
  event.waitUntil(
    self.registration.showNotification(message.title || "여정의 아카이브", {
      body: message.body || "새 알림이 있어요.",
      icon: "/icon-192.png",
      tag: message.tag,
      renotify: Boolean(message.tag),
      data: { url: message.url || "/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // 이 사이트 안의 주소만 연다
  const url = new URL(event.notification.data?.url || "/notifications", self.location.origin);
  event.waitUntil(self.clients.openWindow(url.origin === self.location.origin ? url.href : "/notifications"));
});
