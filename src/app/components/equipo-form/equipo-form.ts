import { Component, inject, input, output, signal } from '@angular/core';
import { EquipoConIntegrantes, IntegranteRama } from '../../entitys/rama.interface';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';
import { RamaService } from '../../services/rama-service/rama-service';
import { LucideArrowRight, LucideX } from '@lucide/angular';

@Component({
  selector: 'app-equipo-form',
  imports: [LucideX, LucideArrowRight],
  templateUrl: './equipo-form.html',
  styleUrl: './equipo-form.css',
})
export class EquipoForm {
  private ramaService = inject(RamaService);
  private notificacionesService = inject(NotificacionService);

  

  integrante = input.required<IntegranteRama>();
  equipos = input.required<EquipoConIntegrantes[]>();

  cerrar = output<void>();
  actualizado = output<IntegranteRama>();

  guardando = signal(false);

  async seleccionarEquipo(equipo: EquipoConIntegrantes) {
    const integrante = this.integrante();

    try {
      this.guardando.set(true);

      // Al moverlo de equipo vuelve a "integrante": guía/subguía se asignan después.
      await this.ramaService.asignarIntegrante(
        integrante.id,
        equipo.id,
        'integrante'
      );

      const actualizado: IntegranteRama = {
        ...integrante,
        equipo_id: equipo.id,
        rol_equipo: 'integrante'
      };

      this.actualizado.emit(actualizado);

      this.notificacionesService.exito(
        'El integrante fue asignado correctamente.',
        '¡Equipo actualizado!'
      );

      this.cerrar.emit();

    } catch (error) {
      console.error('Error al asignar equipo:', error);

      this.notificacionesService.error(
        'No se pudo asignar el integrante.',
        'Algo salió mal.'
      );

    } finally {
      this.guardando.set(false);
    }
  }
}
