import { Component, computed, inject, output, signal } from '@angular/core';
import { LucideArrowRight, LucideCalendar, LucideMapPin } from '@lucide/angular';
import { EventosService } from '../../services/eventos-service/eventos-service';
import { AuthService } from '../../services/auth-service/auth-service';
import { Evento, RespuestaAsistencia } from '../../entitys/evento.interface';

type EstadoAsistencia = 'voy' | 'no_voy' | 'sin-responder';

@Component({
  selector: 'app-mis-eventos',
  imports: [LucideArrowRight, LucideCalendar, LucideMapPin],
  templateUrl: './mis-eventos.html',
  styleUrl: './mis-eventos.css',
})
export class MisEventos {
  private eventosService = inject(EventosService);
  private auth = inject(AuthService);

  // El panel padre cambia de sección cuando se toca "Ver calendario".
  verCalendario = output<void>();

  eventos = signal<Evento[]>([]);
  respuestas = signal(new Map<string, RespuestaAsistencia>());
  cargando = signal(true);
  error = signal('');
  respondiendo = signal<string | null>(null);

  sinResponder = computed(() =>
    this.eventos().filter(e => !this.respuestas().has(e.id)).length
  );

  constructor() {
    this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');

    try {
      const [eventos, respuestas] = await Promise.all([
        this.eventosService.listarProximos(this.auth.rama()),
        this.eventosService.misAsistencias(),
      ]);
      this.eventos.set(eventos);
      this.respuestas.set(respuestas);
    } catch {
      this.error.set('No se pudieron cargar tus próximos eventos.');
    } finally {
      this.cargando.set(false);
    }
  }

  estado(evento: Evento): EstadoAsistencia {
    return this.respuestas().get(evento.id) ?? 'sin-responder';
  }

  // Fecha corta sin depender de la zona horaria del navegador.
  fechaCorta(fecha: string): string {
    return new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', {
      day: 'numeric',
      month: 'short',
    });
  }

  async responder(evento: Evento, respuesta: RespuestaAsistencia) {
    if (this.respondiendo()) return;

    const anterior = this.respuestas().get(evento.id);
    // Se ve al toque; si falla, se vuelve al estado anterior.
    this.respuestas.update(m => new Map(m).set(evento.id, respuesta));
    this.respondiendo.set(evento.id);

    try {
      await this.eventosService.responderAsistencia(evento.id, respuesta);
      this.error.set('');
    } catch {
      this.respuestas.update(m => {
        const copia = new Map(m);
        if (anterior) copia.set(evento.id, anterior);
        else copia.delete(evento.id);
        return copia;
      });
      this.error.set('No se pudo guardar tu respuesta. Intentá de nuevo.');
    } finally {
      this.respondiendo.set(null);
    }
  }
}
