const fallback = { title: "habits", body: "", path: "/" }

const noticeOf = (event) => {
  if (!event.data) return fallback

  try {
    return { ...fallback, ...event.data.json() }
  } catch {
    return { ...fallback, body: event.data.text() }
  }
}

self.addEventListener("install", () => self.skipWaiting())

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

self.addEventListener("push", (event) => {
  const notice = noticeOf(event)

  event.waitUntil(
    self.registration.showNotification(notice.title, {
      body: notice.body,
      icon: "/icon-180.png",
      badge: "/icon-180.png",
      data: { path: notice.path }
    })
  )
})

const focusOrOpen = async (path) => {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
  const open = windows.find((client) => "focus" in client)
  if (open) return open.focus()

  return self.clients.openWindow(path)
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  event.waitUntil(focusOrOpen(event.notification.data?.path ?? "/"))
})
