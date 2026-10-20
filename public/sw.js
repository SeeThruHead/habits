const shell = "habits-shell-v1"

const fallback = { title: "habits", body: "", path: "/" }

const noticeOf = (event) => {
  if (!event.data) return fallback

  try {
    return { ...fallback, ...event.data.json() }
  } catch {
    return { ...fallback, body: event.data.text() }
  }
}

const isAsset = (url) => url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icon")

const fresh = async (request) => {
  const cache = await caches.open(shell)

  try {
    const response = await fetch(request)
    if (response.ok) await cache.put("/", response.clone())
    prune().catch(() => undefined)

    return response
  } catch {
    const kept = await cache.match("/")

    return kept ?? Response.error()
  }
}

const kept = async (request) => {
  const cache = await caches.open(shell)
  const hit = await cache.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())

  return response
}

const assetsIn = (html) => Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (match) => match[1])

const precache = async () => {
  const cache = await caches.open(shell)
  const response = await fetch("/", { cache: "no-cache" })
  if (!response.ok) return
  const html = await response.clone().text()

  await cache.put("/", response)
  await cache.addAll(assetsIn(html))
}

const prune = async () => {
  const cache = await caches.open(shell)
  const page = await cache.match("/")
  if (!page) return
  const current = new Set(assetsIn(await page.text()))
  const keys = await cache.keys()
  const old = keys.filter(
    (key) => new URL(key.url).pathname.startsWith("/assets/") && !current.has(new URL(key.url).pathname)
  )

  await Promise.all(old.map((key) => cache.delete(key)))
}

self.addEventListener("install", (event) =>
  event.waitUntil(
    precache()
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  )
)

self.addEventListener("activate", (event) => event.waitUntil(prune().then(() => self.clients.claim())))

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === "navigate") return event.respondWith(fresh(request))
  if (isAsset(url)) event.respondWith(kept(request))
})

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
