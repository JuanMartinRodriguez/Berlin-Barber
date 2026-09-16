self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let payload = { title: 'Berlin Barber', body: 'Tenés una novedad en tu agenda.', url: '/admin', tag: 'berlin-barber' }
  try {
    if (event.data) payload = { ...payload, ...event.data.json() }
  } catch {
    // Usa el contenido predeterminado si el mensaje recibido no es JSON.
  }
  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: '/berlin-barber-icon-v2-192.png?v=20260916',
    badge: '/berlin-barber-icon-v2-192.png?v=20260916',
    tag: payload.tag,
    data: { url: payload.url },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/admin', self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    const openWindow = windows.find((client) => client.url.startsWith(`${self.location.origin}/admin`))
    if (openWindow) {
      openWindow.navigate(target)
      return openWindow.focus()
    }
    return self.clients.openWindow(target)
  }))
})
