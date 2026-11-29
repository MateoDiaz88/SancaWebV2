import { Component, inject, input, output, signal } from '@angular/core';
import { IntegranteRama, RolEquipo } from '../../entitys/rama.interface';
import { RamaService } from '../../services/rama-service/rama-service';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';
import { LucideCheck, LucideCrown, LucideShieldCheck, LucideUsers, LucideX } from '@lucide/angular';

@Component({
  selector: 'app-asignar-rol',
  imports: [LucideX,LucideUsers,LucideCheck, LucideCrown,LucideShieldCheck  ],
  templateUrl: './asignar-rol.html',
  styleUrl: './asignar-rol.css',
})
export class AsignarRol {
  private ramaService = inject(RamaService);
  private notificacionesService = inject(NotificacionService);


  integrante = input.required<IntegranteRama>();

  cerrar = output<void>();
  actualizado = output<IntegranteRama>();

  rolSeleccionado = signal<RolEquipo>('integrante');
  guardando = signal(false);

  ngOnInit() {
    this.rolSeleccionado.set(
      this.integrante().rol_equipo ?? 'integrante'
    );
  }

  integrantesEquipo = input.required<IntegranteRama[]>();

  // Guía y subguía son únicos por equipo: no se puede pisar el rol de otro integrante.
  rolDisponible(rol: 'guia' | 'subguia'): boolean {
    return !this.integrantesEquipo().some(
      integrante =>
        integrante.rol_equipo === rol &&
        integrante.id !== this.integrante().id
    );
  }

  async cambiarRolIntegrante() {
    const integrante = this.integrante();
    const rol = this.rolSeleccionado();

    if (rol === integrante.rol_equipo) {
      this.cerrar.emit();
      return;
    }

    try {
      this.guardando.set(true);

      await this.ramaService.cambiarRol(integrante.id, rol);

      const actualizado: IntegranteRama = {
        ...integrante,
        rol_equipo: rol
      };

      this.actualizado.emit(actualizado);

      this.notificacionesService.exito(
        'El rol se actualizó correctamente.',
        '¡Integrante actualizado!'
      );

      this.cerrar.emit();

    } catch (error) {
      console.error(error);

      this.notificacionesService.error(
        'No se pudo cambiar el rol.',
        'Algo salió mal.'
      );

    } finally {
      this.guardando.set(false);
    }
  }

  puedeGuardar(): boolean {
    const rol = this.rolSeleccionado();

    if (rol === 'integrante') return true;

    return this.rolDisponible(rol);
  }
}
