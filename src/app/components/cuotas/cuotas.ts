import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { NombreRama, Usuario } from '../../entitys/usuario.interface';
import { LucideCheck, LucideX } from '@lucide/angular';
import { CuotasService } from '../../services/cuotas-service/cuotas-service';
import { Cuota, CuotasConfig } from '../../entitys/cuotas.interface';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';
import { FormsModule } from '@angular/forms';


const MESES = [
  { n: 3, label: 'Mar' }, { n: 4, label: 'Abr' }, { n: 5, label: 'May' },
  { n: 6, label: 'Jun' }, { n: 7, label: 'Jul' }, { n: 8, label: 'Ago' },
  { n: 9, label: 'Sep' }, { n: 10, label: 'Oct' }, { n: 11, label: 'Nov' },
  { n: 12, label: 'Dic' },
];


@Component({
  selector: 'app-cuotas',
  imports: [LucideCheck, LucideX, FormsModule],
  templateUrl: './cuotas.html',
  styleUrl: './cuotas.css',
})
export class Cuotas {

  private hoy = new Date();
  private cuotasService = inject(CuotasService); // Injeccion del servicio de las cuotas
  notificacionesService = inject(NotificacionService); // Injeccion del servicio de las notificaciones


  cuotas = signal<Cuota[]>([]);
  montoEditado = signal(0);


  config = signal<CuotasConfig[]>([]);
  cargando = signal(true);
  updating = signal(false);
  error = signal('');
  usuarios = input.required<Usuario[]>();

  // Confirmación antes de revertir un pago (desmarcar es destructivo).
  cuotaARevertir = signal<{ userId: string; month: number; nombre: string } | null>(null);
  revirtiendo = signal(false);

  // Celdas con una escritura en curso: evita doble click y requests duplicados.
  guardandoCeldas = signal(new Set<string>());


  // --- Filtros ---
  meses = MESES;
  anio = signal(this.hoy.getFullYear());
  anios = [this.hoy.getFullYear() - 1, this.hoy.getFullYear()];
  busqueda = signal('');
  rama = signal<NombreRama | ''>('');
  estado = signal<'todos' | 'aldia' | 'deuda'>('todos');


  constructor() {

    // la config se trae una vez
    this.cuotasService.listarConfig() // funcion del servicio de las cuotas que traer la configuracion de las cuotas(el monto)
      .then(c => {
        this.config.set(c)
        this.montoEditado.set(this.montoAnual())
      })
      .catch(() => this.error.set('No se pudo cargar la configuración.'));

    // las cuotas se traen al abrir y cada vez que cambia el año
    effect(async () => {
      await this.cargarCuotas(this.anio());
    });

  }


  // Último mes que ya debería estar pago
  // COMPUTED: Es una variable que depende de otra variable para cambiar su estado, es decir que cuando cambia
  // el valor de la variable independiente,el valor de la variable dependiente tambien cambia
  private mesLimite = computed(() => {
    const y = this.hoy.getFullYear();
    if (this.anio() < y) return 12;
    if (this.anio() > y) return 2;          // año futuro: nada vence todavía
    return this.hoy.getMonth() + 1;
  });


  // --- Monto del año elegido ---
  montoAnual = computed(() => {
    const year = this.anio();
    const hoy = new Date().toISOString().split('T')[0];

    const configuracion = this.config()
      .filter(c => c.year === year && c.vigente_desde <= hoy)
      .sort((a, b) =>
        b.vigente_desde.localeCompare(a.vigente_desde)
      );

    return configuracion[0]?.amount ?? 0;
  });
  sinConfig = computed(() => !this.config().some(c => c.year === this.anio()));

  async cargarCuotas(year: number) {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.cuotas.set(await this.cuotasService.listar(year));
    } catch {
      this.error.set('No se pudieron cargar las cuotas.');
    } finally {
      this.cargando.set(false);
    }
  }

  // usuarioId -> meses pagos del año elegido
  // 'pagadas' ahora mira el campo paid
  private pagadas = computed(() => {
    const mapa = new Map<string, Set<number>>();
    for (const c of this.cuotas()) {
      if (c.year !== this.anio() || !c.paid) continue;
      if (!mapa.has(c.userId)) mapa.set(c.userId, new Set());
      mapa.get(c.userId)!.add(c.month);
    }
    return mapa;
  });

  // userId -> mes de ingreso expresado como año*12 + mes
  private ingresos = computed(() => {
    const mapa = new Map<string, number>();
    for (const u of this.usuarios()) {
      const [y, m] = (u.fechaIngreso ?? '2000-01-01').split('-').map(Number);
      mapa.set(u.id, y * 12 + m);
    }
    return mapa;
  });


  // Sirve para saber el estado actual de las cuotas, es decir si no la pagó(debe), esta paga(pagada), o si todavia no se llegó a ese mes(futura) 
  estadoCuota(id: string, mes: number): 'pagada' | 'debe' | 'futura' | 'sin' {
    if (this.pagadas().get(id)?.has(mes)) return 'pagada';      // si ya se cobró, se muestra
    if (this.anio() * 12 + mes < (this.ingresos().get(id) ?? 0)) return 'sin';
    return mes <= this.mesLimite() ? 'debe' : 'futura';
  }

  adeuda(id: string): number {
    return this.meses.filter(m => this.estadoCuota(id, m.n) === 'debe').length;
  }

  deuda(id: string): number {
    return this.adeuda(id) * this.montoAnual();
  }

  // --- Quiénes aparecen en la tabla ---
  // Solo protagonistas activos: de acá nace cada fila
  private protagonistas = computed(() =>
    this.usuarios().filter(u => u.rol === 'protagonista' && u.activo),
  );


  // Usa un filter en el que va comprobando varias condiciones, el usuario que pase a esas condiciones, se va a mostrar
  filas = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return this.protagonistas().filter(u => {
      if (q && !`${u.nombre} ${u.apellido} ${u.dni}`.toLowerCase().includes(q)) return false;
      if (this.rama() && u.rama !== this.rama()) return false;
      const debe = this.adeuda(u.id) > 0;
      if (this.estado() === 'aldia' && debe) return false;
      if (this.estado() === 'deuda' && !debe) return false;
      return true;
    });
  });


  total = computed(() => this.protagonistas().length);
  conDeuda = computed(() => this.protagonistas().filter(u => this.adeuda(u.id) > 0).length);
  alDia = computed(() => this.total() - this.conDeuda());


  private claveCelda(userId: string, month: number) {
    return `${userId}-${this.anio()}-${month}`;
  }

  guardandoCelda(userId: string, month: number) {
    return this.guardandoCeldas().has(this.claveCelda(userId, month));
  }

  private marcarGuardando(userId: string, month: number, valor: boolean) {
    this.guardandoCeldas.update(s => {
      const next = new Set(s);
      const k = this.claveCelda(userId, month);
      if (valor) next.add(k);
      else next.delete(k);
      return next;
    });
  }

  nombreMes(month: number) {
    return this.meses.find(m => m.n === month)?.label ?? String(month);
  }

  nombreUsuario(userId: string) {
    const u = this.usuarios().find(x => x.id === userId);
    return u ? `${u.nombre} ${u.apellido}` : 'el protagonista';
  }

  // Cambio de estado de la cuota. Marcar como paga es directo; desmarcar pide confirmación.
  async toggle(userId: string, month: number) {
    if (this.sinConfig()) return;
    if (this.estadoCuota(userId, month) === 'sin') return;
    if (this.guardandoCelda(userId, month)) return;
    if (this.revirtiendo()) return;

    const existente = this.cuotas().find(
      c => c.userId === userId && c.year === this.anio() && c.month === month,
    );
    const estabaPaga = existente?.paid ?? false;

    if (estabaPaga) {
      this.cuotaARevertir.set({ userId, month, nombre: this.nombreUsuario(userId) });
      return;
    }

    await this.marcarPaga(userId, month);
  }

  cancelarReversion() {
    if (this.revirtiendo()) return;
    this.cuotaARevertir.set(null);
  }

  async confirmarReversion() {
    const objetivo = this.cuotaARevertir();
    if (!objetivo) return;
    this.revirtiendo.set(true);
    try {
      await this.marcarImpaga(objetivo.userId, objetivo.month);
      this.cuotaARevertir.set(null);
    } finally {
      this.revirtiendo.set(false);
    }
  }

  private async marcarPaga(userId: string, month: number) {
    const year = this.anio();
    const monto = this.montoAnual();
    const anterior = this.cuotas();
    const existente = anterior.find(
      c => c.userId === userId && c.year === year && c.month === month,
    );
    const hoy = new Date().toISOString().split('T')[0];

    // Cambio optimista: se refleja al instante y se revierte si el servidor falla.
    if (!existente) {
      this.cuotas.update(l => [
        ...l,
        { id: crypto.randomUUID(), userId, year, month, paid: true, paidAt: hoy, amount: monto },
      ]);
    } else {
      this.cuotas.update(l => l.map(c => c.id !== existente.id ? c : { ...c, paid: true, paidAt: hoy, amount: monto }));
    }

    this.marcarGuardando(userId, month, true);
    try {
      const guardada = await this.cuotasService.marcarPaga(userId, year, month);
      // Reemplazamos la fila optimista por la real que devolvió el servidor (id/monto/fecha reales).
      this.cuotas.update(l => {
        const sinOptimista = l.filter(c => !(c.userId === userId && c.year === year && c.month === month && c.id !== guardada.id));
        const idx = sinOptimista.findIndex(c => c.id === guardada.id);
        if (idx >= 0) {
          const copia = [...sinOptimista];
          copia[idx] = guardada;
          return copia;
        }
        return [...sinOptimista, guardada];
      });
      this.notificacionesService.exito('Cuota registrada', 'El pago se guardó correctamente.');
    } catch {
      this.cuotas.set(anterior);
      this.notificacionesService.error('No se pudo guardar el cambio. Intentá de nuevo.');
    } finally {
      this.marcarGuardando(userId, month, false);
    }
  }

  private async marcarImpaga(userId: string, month: number) {
    const year = this.anio();
    const anterior = this.cuotas();
    const existente = anterior.find(
      c => c.userId === userId && c.year === year && c.month === month,
    );
    if (!existente) return;

    this.cuotas.update(l => l.map(c => c.id !== existente.id ? c : { ...c, paid: false, paidAt: null, amount: null }));

    this.marcarGuardando(userId, month, true);
    try {
      const guardada = await this.cuotasService.marcarImpaga(userId, year, month);
      this.cuotas.update(l => l.map(c => c.id === guardada.id ? guardada : c));
      this.notificacionesService.exito('Pago revertido', 'La cuota volvió a quedar como impaga.');
    } catch {
      this.cuotas.set(anterior);
      this.notificacionesService.error('No se pudo revertir el pago. Intentá de nuevo.');
    } finally {
      this.marcarGuardando(userId, month, false);
    }
  }

  async cambiarConfig(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) {
      this.notificacionesService.error('Ingresá un importe válido.');
      return;
    }

    this.updating.set(true);
    try {
      const nuevaConfig = await this.cuotasService.agregarConfig(
        amount,
        this.anio()
      );

      this.config.update(lista => [...lista, nuevaConfig]);
      this.montoEditado.set(this.montoAnual());
      this.notificacionesService.exito(
        '¡Importe actualizado!',
        'El nuevo precio se guardó correctamente.'
      );
    } catch (error) {
      console.error(error);
      this.notificacionesService.error('No se pudo actualizar el importe.');
    } finally {
      this.updating.set(false);
    }
  }
}

