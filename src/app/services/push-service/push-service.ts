import { inject, Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { SupabaseService } from '../supabase-service/supabase-service';

export type DatosPush = {
  titulo: string;
  cuerpo: string;
  rama: string | null;
  url?: string;
};

@Injectable({
  providedIn: 'root',
})
export class PushService {
  private supabase = inject(SupabaseService).supabase;

  activo = signal(false);
  soportado = typeof window !== 'undefined' &&
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  constructor() {
    void this.verificarEstado();
  }

  // Al volver a entrar, el botón debe reflejar si ya hay una suscripción en este dispositivo.
  private async verificarEstado() {
    if (!this.soportado || Notification.permission !== 'granted') return;

    const registro = await navigator.serviceWorker.getRegistration();
    const suscripcion = await registro?.pushManager.getSubscription();
    this.activo.set(!!suscripcion);
  }

  /**
   * El permiso se pide acá adentro: este método solo se llama desde el clic del usuario.
   * Registramos el service worker recién en ese momento (no hay PWA ni caché offline).
   */
  async activar(): Promise<void> {
    if (!this.soportado) throw new Error('Este navegador no admite notificaciones push.');

    const permiso = await Notification.requestPermission();
    if (permiso !== 'granted') throw new Error('Permiso de notificaciones denegado.');

    const registro = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;

    const suscripcion = await registro.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: this.clavePublica(),
    });

    const json = suscripcion.toJSON();
    await this.llamar('registrar-push', {
      suscripcion: { endpoint: json.endpoint, keys: json.keys },
    });

    this.activo.set(true);
  }

  async desactivar(): Promise<void> {
    const registro = await navigator.serviceWorker.getRegistration();
    const suscripcion = await registro?.pushManager.getSubscription();

    if (suscripcion) {
      // Si falla la baja en el servidor, igual se desuscribe el dispositivo.
      try {
        await this.llamar('registrar-push', {
          baja: true,
          endpoint: suscripcion.endpoint,
        });
      } finally {
        await suscripcion.unsubscribe();
      }
    }

    this.activo.set(false);
  }

  // Envío best-effort: los servicios que crean avisos/eventos ignoran el resultado.
  async enviar(datos: DatosPush): Promise<void> {
    await this.llamar('enviar-push', datos);
  }

  private async llamar(funcion: string, body: Record<string, unknown>): Promise<void> {
    const { data: { session } } = await this.supabase.auth.getSession();
    if (!session) throw new Error('Sesión expirada.');

    // invoke() agrega el Bearer del usuario; la Edge Function valida el token con auth.getUser().
    const { error } = await this.supabase.functions.invoke(funcion, { body });
    if (error) throw error;
  }

  // La clave VAPID pública está en base64url; la API de Push espera bytes.
  private clavePublica(): Uint8Array<ArrayBuffer> {
    const base64 = environment.vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/');
    const relleno = base64.length % 4 ? '='.repeat(4 - base64.length % 4) : '';
    return Uint8Array.from(atob(base64 + relleno), (c) => c.charCodeAt(0));
  }
}
