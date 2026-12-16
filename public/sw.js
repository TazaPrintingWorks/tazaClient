/* Taza service worker: display server-authorized push messages and open only local app paths. */
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Taza Operations", body: event.data.text(), url: "/alerts" };
  }

  const title = typeof payload.title === "string" ? payload.title : "Taza Operations";
  const body = typeof payload.body === "string" ? payload.body : "You have a new notification.";
  const url = typeof payload.url === "string" && payload.url.startsWith("/") && !payload.url.startsWith("//")
    ? payload.url
    : "/alerts";

  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: "/taza-mark.png",
    badge: "/taza-mark.png",
    tag: "taza-notification",
    data: { url },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const requestedUrl = event.notification.data?.url;
  const targetUrl = typeof requestedUrl === "string" && requestedUrl.startsWith("/") && !requestedUrl.startsWith("//")
    ? requestedUrl
    : "/alerts";

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(targetUrl);
        return;
      }
    }
    await self.clients.openWindow(targetUrl);
  })());
});
