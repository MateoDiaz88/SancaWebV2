import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HitoHistoria } from '../../entitys/hito-historia.interface';
import { HistoriaService } from '../../services/historia-service/historia-service';
import { Reveal } from '../../shared/reveal/reveal';
import { estiloFoto } from '../../shared/utils/estilo-foto';

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

@Component({
  selector: 'app-historia',
  imports: [RouterLink, Reveal],
  templateUrl: './historia.html',
  styleUrl: './historia.css',
})
export class Historia implements OnInit {
  private historiaService = inject(HistoriaService);

  hitos = signal<HitoHistoria[]>([]);
  cargando = signal(true);
  error = signal('');
  estiloFoto = estiloFoto;

  async ngOnInit() {
    await this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.hitos.set(await this.historiaService.todos());
    } catch {
      this.error.set('No se pudo cargar la historia. Probá de nuevo en un rato.');
    } finally {
      this.cargando.set(false);
    }
  }

  anio(fecha: string) {
    return fecha.slice(0, 4);
  }

  // la fecha viene como 'YYYY-MM-DD'; se corta a mano para no depender de la zona horaria ni del locale
  fechaTexto(fecha: string) {
    const dia = Number(fecha.slice(8, 10));
    const mes = MESES[Number(fecha.slice(5, 7)) - 1];
    return `${dia} de ${mes} de ${this.anio(fecha)}`;
  }
}
