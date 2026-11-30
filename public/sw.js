// Service worker mínimo: solo muestra la notificación y abre la app al tocarla.
// No hay caché offline ni Angular PWA.

self.addEventListener('push', (event) => {
  let datos = {};

  try {
    datos = event.data ? event.data.json() : {};
  } catch {
    datos = { title: 'SanCa', body: event.data?.text() ?? '' };
  }

  event.waitUntil(
    self.registration.showNotification(datos.title || 'SanCa', {
      body: datos.body || '',
      icon: 'assets/img/logo.jpg',
      data: { url: datos.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      const abierta = ventanas.find((v) => v.url.includes(url) && 'focus' in v);
      if (abierta) return abierta.focus();
      return self.clients.openWindow(url);
    }),
  );
});
