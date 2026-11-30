import { Component, inject, input, signal } from '@angular/core';
import { LucideBell, LucideBellOff } from '@lucide/angular';
import { PushService } from '../../services/push-service/push-service';

@Component({
  selector: 'app-push-toggle',
  imports: [LucideBell, LucideBellOff],
  templateUrl: './push-toggle.html',
  styleUrl: './push-toggle.css',
})
export class PushToggle {
  // true en el panel admin, donde el botón va en el sidebar oscuro
  compacto = input(false);

  push = inject(PushService);
  cargando = signal(false);
  mensaje = signal('');

  async alternar() {
    if (this.cargando()) return;

    this.cargando.set(true);
    this.mensaje.set('');

    try {
      if (this.push.activo()) {
        await this.push.desactivar();
        this.mensaje.set('Notificaciones desactivadas.');
      } else {
        await this.push.activar();
        this.mensaje.set('Notificaciones activadas.');
      }
    } catch (e) {
      this.mensaje.set(e instanceof Error ? e.message : 'No se pudo cambiar la configuración.');
    } finally {
      this.cargando.set(false);
    }
  }
}
