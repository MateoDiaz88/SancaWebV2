import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';
import { RamaService } from '../../services/rama-service/rama-service';
import { Equipo, EquipoConIntegrantes, Rama } from '../../entitys/rama.interface';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideUsers, LucideX } from '@lucide/angular';

@Component({
  selector: 'app-crear-equipo-form',
  imports: [ReactiveFormsModule, LucideX, LucideUsers],
  templateUrl: './crear-equipo-form.html',
  styleUrl: './crear-equipo-form.css',
})
export class CrearEquipoForm {
  private fb = inject(FormBuilder);
  private ramaService = inject(RamaService);
  private notificacionesService = inject(NotificacionService);

  ramaId = input.required<string>();

  equipo = input<EquipoConIntegrantes | null>(null);


  constructor() {
    // El mismo modal sirve para crear y editar: el effect lo resetea cuando cambia el input.
    effect(() => {
      const equipo = this.equipo();

      if (equipo) {
        this.form.reset({
          nombre: equipo.nombre,
          color: equipo.color
        });
      } else {
        this.form.reset({
          nombre: '',
          color: '#8B4656'
        });
      }
    });
  }
  editando = computed(() => this.equipo() !== null);


  cerrar = output<void>();
  creado = output<EquipoConIntegrantes>();
  guardando = signal(false);

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    color: ['#8B4656', Validators.required]
  });



  cambiarColor(color: string) {
    this.form.controls.color.setValue(color);
  }


  async submit() {
    if (this.form.invalid || this.guardando()) {
      this.form.markAllAsTouched();
      return;
    }

    try {
      this.guardando.set(true);

      const { nombre, color } = this.form.getRawValue();

      if (this.editando()) {
        const equipoActual = this.equipo()!;

        const equipoActualizado = await this.ramaService.actualizarEquipo(
          equipoActual.id,
          nombre.trim(),
          color
        );

        // actualizarEquipo no devuelve integrantes: se conservan los que ya tenía el equipo.
        this.creado.emit({
          ...equipoActualizado,
          integrantes: equipoActual.integrantes
        });

        this.notificacionesService.exito(
          'Los cambios se guardaron correctamente.',
          '¡Equipo actualizado!'
        );

      } else {
        const equipo = await this.ramaService.crearEquipo(
          nombre.trim(),
          this.ramaId(),
          color
        );

        this.creado.emit({
          ...equipo,
          integrantes: []
        });

        this.notificacionesService.exito(
          'El equipo se creó correctamente.',
          '¡Equipo creado!'
        );
      }

      this.cerrar.emit();

    } catch (error) {
      console.error('Error al guardar equipo:', error);

      this.notificacionesService.error(
        'No se pudo guardar el equipo. Verificá que no exista otro con el mismo nombre.',
        'Algo salió mal.'
      );

    } finally {
      this.guardando.set(false);
    }
  }



}
