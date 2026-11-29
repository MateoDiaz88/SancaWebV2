import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Cuota, EstadoCuota } from '../../entitys/cuotas.interface';
import { AuthService } from '../../services/auth-service/auth-service';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { DatePipe, NgClass } from '@angular/common';
import { CuotasService } from '../../services/cuotas-service/cuotas-service';

@Component({
  selector: 'app-mis-cuotas',
  imports: [LucideChevronLeft, LucideChevronRight, DatePipe, NgClass],
  templateUrl: './mis-cuotas.html',
  styleUrl: './mis-cuotas.css',
})
export class MisCuotas implements OnInit {
  // dentro de la clase
  cuotas = signal<Cuota[]>([]);
  anio = signal(new Date().getFullYear());

  authService = inject(AuthService);
  cuotasService = inject(CuotasService);

  cargando = signal(true);
  error = signal('');


  meses = [
    'Enero', 'Febrero', 'Marzo', 'Abril',
    'Mayo', 'Junio', 'Julio', 'Agosto',
    'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];


  readonly mesesCiclo = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  private hoy = new Date();

  async ngOnInit() {
    await this.cargarCuotas();
  }


  async cargarCuotas() {
    this.cargando.set(true);
    this.error.set('');

    try {
      const cuotas = await this.cuotasService.obtenerCuotasById(this.authService.idUsuario()); // tu llamada actual
      this.cuotas.set(cuotas);
    } catch (e) {
      this.error.set('No se pudieron cargar las cuotas.');
    } finally {
      this.cargando.set(false);
    }
  }

  cuotasAnio = computed(() =>
    this.mesesCiclo.map((mes) => {
      const cuota = this.cuotas().find((c) => c.month === mes && c.year === this.anio());

      let estado: EstadoCuota = 'sin-cargar';
      if (cuota) {
        const pasado =
          this.anio() < this.hoy.getFullYear() ||
          (this.anio() === this.hoy.getFullYear() && mes < this.hoy.getMonth() + 1);
        estado = cuota.paid ? 'pagada' : pasado ? 'vencida' : 'pendiente';
      }
      return { mes, cuota, estado };
    })
  );

  // primero lo que debe, al final lo pagado; dentro de cada grupo queda el orden de los meses
  // (sort es estable: si dos tienen la misma prioridad, respeta el orden en que venían)
  private readonly prioridad: Record<EstadoCuota, number> = { vencida: 0, pendiente: 0, 'sin-cargar': 1, pagada: 2 };
  cuotasOrdenadas = computed(() =>
    [...this.cuotasAnio()].sort((a, b) => this.prioridad[a.estado] - this.prioridad[b.estado])
  );

  pagadas = computed(() => this.cuotasAnio().filter((c) => c.estado === 'pagada').length);
  pendientes = computed(
    () => this.cuotasAnio().filter((c) => c.estado === 'pendiente' || c.estado === 'vencida').length
  );
  totalAPagar = computed(() =>
    this.cuotasAnio()
      .filter((c) => c.estado === 'pendiente' || c.estado === 'vencida')
      .reduce((acc, c) => acc + (c.cuota?.amount ?? 0), 0)
  );

  anioAnterior() { this.anio.update((a) => a - 1); }
  anioSiguiente() { this.anio.update((a) => a + 1); }

  etiqueta(estado: EstadoCuota): string {
    return { pagada: 'Pagada', pendiente: 'Pendiente', vencida: 'Vencida', 'sin-cargar': 'Sin cargar' }[estado];

  }

  formatearImporte(importe: number | null): string {
    if (importe === null) return 'Sin importe asignado';

    return importe.toLocaleString('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0
    });
  }

}
