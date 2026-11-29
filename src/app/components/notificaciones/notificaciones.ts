import { Component, computed, inject, output, signal } from '@angular/core';
import { LucideBell, LucideCake, LucideCalendar, LucideMegaphone, LucideWallet, LucideX } from '@lucide/angular';
import { AuthService } from '../../services/auth-service/auth-service';
import { AvisosService } from '../../services/avisos-services/avisos-service';
import { EventosService } from '../../services/eventos-service/eventos-service';
import { CuotasService } from '../../services/cuotas-service/cuotas-service';
import { UsuariosService } from '../../services/usuarios-service/usuarios-service';

export type SeccionDestino = 'inicio' | 'calendario' | 'cuotas';

interface Notificacion {
  id: string;
  tipo: 'aviso' | 'evento' | 'cumple' | 'cuota';
  titulo: string;
  detalle: string;
  fecha: string;            // ISO: decide el orden y si es "nueva"
  destino: SeccionDestino;  // a qué sección del panel lleva al tocarla
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const pad = (n: number) => String(n).padStart(2, '0');
const isoLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

@Component({
  selector: 'app-notificaciones',
  imports: [LucideBell, LucideX, LucideMegaphone, LucideCalendar, LucideCake, LucideWallet],
  templateUrl: './notificaciones.html',
  styleUrl: './notificaciones.css',
  host: { '(document:keydown.escape)': 'abierto.set(false)' },
})
export class Notificaciones {
  private authService = inject(AuthService);
  private avisosService = inject(AvisosService);
  private eventosService = inject(EventosService);
  private cuotasService = inject(CuotasService);
  private usuariosService = inject(UsuariosService);

  // el panel padre cambia de sección cuando se toca una notificación
  ir = output<SeccionDestino>();

  abierto = signal(false);
  items = signal<Notificacion[]>([]);

  // "nueva" = posterior a la última vez que abrió la campanita (se guarda por usuario en este navegador)
  private clave = `notificaciones-vistas-${this.authService.idUsuario()}`;
  ultimaVista = signal(localStorage.getItem(this.clave) ?? '');
  vistaAnterior = signal(this.ultimaVista());   // para resaltar las nuevas mientras el panel está abierto

  noLeidas = computed(() => this.items().filter(i => i.fecha > this.ultimaVista()).length);

  constructor() {
    this.cargar();
  }

  esNueva(n: Notificacion) {
    return n.fecha > this.vistaAnterior();
  }

  alternar() {
    if (this.abierto()) { this.abierto.set(false); return; }
    this.vistaAnterior.set(this.ultimaVista());
    const ahora = new Date().toISOString();
    this.ultimaVista.set(ahora);
    localStorage.setItem(this.clave, ahora);
    this.abierto.set(true);
  }

  elegir(n: Notificacion) {
    this.abierto.set(false);
    this.ir.emit(n.destino);
  }

  private async cargar() {
    const rama = this.authService.rama();
    const rol = this.authService.rol();
    const id = this.authService.idUsuario();
    const hoy = new Date();
    const hoyIso = isoLocal(hoy);
    const en3Dias = isoLocal(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 3));
    // los recordatorios del día cuentan como nuevos una vez por día
    const inicioDeHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).toISOString();

    // cada fuente por separado: si una falla (por ejemplo, la función de cumpleaños no existe), las otras igual se muestran
    const [avisos, eventos, cumples, cuota] = await Promise.allSettled([
      this.avisosService.cargarAvisos(rama),
      this.eventosService.listar(hoyIso, en3Dias),
      this.usuariosService.cumplesDeMiRama(),
      rol === 'protagonista' && id ? this.cuotasService.obtenerUltimaCuota(id) : Promise.resolve(null),
    ]);

    const lista: Notificacion[] = [];

    if (avisos.status === 'fulfilled') {
      for (const a of avisos.value) {
        lista.push({
          id: 'aviso-' + a.id, tipo: 'aviso', destino: 'inicio', fecha: a.created_at,
          titulo: a.importante ? `Importante: ${a.titulo}` : a.titulo,
          detalle: a.rama ? 'Aviso de tu rama' : 'Aviso del grupo',
        });
      }
    }

    if (eventos.status === 'fulfilled') {
      for (const e of eventos.value.filter(e => !e.rama || e.rama === rama)) {
        const cuando = e.fecha <= hoyIso ? 'Hoy' : e.fecha === isoLocal(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1)) ? 'Mañana' : `El ${Number(e.fecha.slice(8))}/${Number(e.fecha.slice(5, 7))}`;
        lista.push({
          id: 'evento-' + e.id, tipo: 'evento', destino: 'calendario', fecha: inicioDeHoy,
          titulo: e.titulo,
          detalle: `${cuando}${e.hora ? ' a las ' + e.hora.slice(0, 5) + ' hs' : ''}${e.lugar ? ' · ' + e.lugar : ''}`,
        });
      }
    }

    if (cumples.status === 'fulfilled') {
      for (const c of cumples.value.filter(c => c.mes === hoy.getMonth() + 1 && c.dia === hoy.getDate())) {
        const propio = c.id === id;
        lista.push({
          id: 'cumple-' + c.id, tipo: 'cumple', destino: 'calendario', fecha: inicioDeHoy,
          titulo: propio ? `¡Feliz cumpleaños, ${c.nombre}!` : `Hoy cumple ${c.nombre} ${c.apellido}`,
          detalle: propio ? 'Toda la rama te saluda' : 'No te olvides de saludar',
        });
      }
    }

    if (cuota.status === 'fulfilled' && cuota.value) {
      lista.push({
        id: 'cuota', tipo: 'cuota', destino: 'cuotas', fecha: inicioDeHoy,
        titulo: 'Tenés una cuota pendiente',
        detalle: `Cuota de ${MESES[cuota.value.month - 1]} ${cuota.value.year}`,
      });
    }

    this.items.set(lista.sort((a, b) => b.fecha.localeCompare(a.fecha)));
  }
}
