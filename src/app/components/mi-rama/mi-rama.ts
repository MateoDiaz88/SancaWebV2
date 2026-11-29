import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../services/auth-service/auth-service';
import { RamaService } from '../../services/rama-service/rama-service';
import { EquipoConIntegrantes, IntegranteRama, Rama, RolEquipo } from '../../entitys/rama.interface';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';
import { LucideEllipsis, LucidePencil, LucidePlus, LucideShieldCheck, LucideStar, LucideUsers, LucideX } from '@lucide/angular';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AsignarRol } from '../asignar-rol/asignar-rol';
import { EquipoForm } from '../equipo-form/equipo-form';
import { CrearEquipoForm } from '../crear-equipo-form/crear-equipo-form';

@Component({
  selector: 'app-mi-rama',
  imports: [LucidePlus, LucidePencil, LucideEllipsis, ReactiveFormsModule, LucideStar, AsignarRol, EquipoForm, CrearEquipoForm, LucideShieldCheck, LucideUsers],
  templateUrl: './mi-rama.html',
  styleUrl: './mi-rama.css',
})
export class MiRama {
  authService = inject(AuthService);
  notificacionesService = inject(NotificacionService);
  private ramaService = inject(RamaService);
  fb = inject(FormBuilder);


  equipos = signal<EquipoConIntegrantes[]>([]);
  cargando = signal(true);
  error = signal<string | null>('');
  guardandoAsignacion = signal(false);

  equipoEditando = signal<EquipoConIntegrantes | null>(null);


  rama = signal<Rama | null>(null);

  modalCrearEquipo = signal(false);

  modalAsignarEquipo = signal(false);


  // MODAL PARA ASIGNAR EL ROL
  modalAsignarRol = signal(false);
  equipoSeleccionado = signal<EquipoConIntegrantes | null>(null);
  rolSeleccionado = signal<RolEquipo>('integrante');

  menuAbiertoPara = signal<string | null>(null);
  integranteSeleccionado = signal<IntegranteRama | null>(null);


  vista = signal<'equipos' | 'integrantes'>('equipos');

  integrantes = signal<IntegranteRama[]>([]);

  integrantesSinEquipo = computed(() =>
    this.integrantes().filter(i => !i.equipo_id)
  );

  totalIntegrantes = computed(() => this.integrantes().length);

  totalEquipos = computed(() => this.equipos().length);
  nombreEquipo(id: string): string {
    return this.equipos().find(e => e.id === id)?.nombre ?? 'Sin equipo';
  }

  async ngOnInit() {
    await this.cargarDatos();
  }

  form = this.fb.nonNullable.group({
    nombre: ["", Validators.required],
    color: ["#8B4656", Validators.required]
  })

  async cargarDatos() {
    try {
      this.cargando.set(true);
      this.error.set(null);

      // 1. Obtener el nombre de la rama del usuario logueado
      const nombreRama = this.authService.rama();

      if (!nombreRama) {
        throw new Error('No se encontró la rama del usuario.');
      }

      // 2. Buscar la rama para obtener su UUID
      const rama = await this.ramaService.obtenerRamaPorNombre(nombreRama);

      if (!rama) {
        throw new Error('No se encontró la rama en la base de datos.');
      }

      this.rama.set(rama);

      // 3. Obtener equipos e integrantes en paralelo
      const [equipos, integrantes] = await Promise.all([
        this.ramaService.listarEquipos(rama.id),
        this.ramaService.listarIntegrantes(rama.id)
      ]);

      this.integrantes.set(integrantes);

      // 4. Asociar los integrantes con sus respectivos equipos
      const equiposConIntegrantes: EquipoConIntegrantes[] = equipos.map(equipo => ({
        ...equipo,
        integrantes: integrantes.filter(
          integrante => integrante.equipo_id === equipo.id
        )
      }));

      this.equipos.set(equiposConIntegrantes);

    } catch (error) {
      console.error('Error al cargar Mi Rama:', error);
      this.error.set(
        error instanceof Error
          ? error.message
          : 'No se pudo cargar la información de la rama.'
      );
    } finally {
      this.cargando.set(false);
    }
  }



  administrarIntegrante(persona: IntegranteRama) {
    this.menuAbiertoPara.update(actual =>
      actual === persona.id ? null : persona.id
    );
  }

  cambiarRol(persona: IntegranteRama) {
    this.integranteSeleccionado.set(persona);
    this.menuAbiertoPara.set(null);
    this.modalAsignarRol.set(true);
  }

  cambiarEquipo(persona: IntegranteRama) {
    this.integranteSeleccionado.set(persona);
    this.menuAbiertoPara.set(null);
    this.modalAsignarEquipo.set(true);
  }

  asignarEquipo(persona: IntegranteRama) {
    this.modalAsignarEquipo.set(!this.modalAsignarEquipo());
    this.integranteSeleccionado.set(persona);

  }

  editarEquipo(equipo: EquipoConIntegrantes) {
    this.equipoEditando.set(equipo);
    this.toggleCrearEquipo();
  }

  toggleCrearEquipo() {
    this.modalCrearEquipo.update(valor => !valor);

    if (!this.modalCrearEquipo()) {
      this.form.reset({
        nombre: '',
        color: '#8B4656'
      });
    }
  }

  toggleAsignarEquipo() {
    this.modalAsignarEquipo.set(!this.modalAsignarEquipo());
  }

  abrirModalRol(integrante: IntegranteRama) {
    this.integranteSeleccionado.set(integrante);
    this.modalAsignarRol.set(true);
  }

  actualizarIntegrante(integrante: IntegranteRama) {
    // Actualizar la lista general de integrantes
    this.integrantes.update(lista =>
      lista.map(i =>
        i.id === integrante.id ? integrante : i
      )
    );

    // Actualizar los integrantes de cada equipo
    this.equipos.update(lista =>
      lista.map(equipo => {
        // Primero lo eliminamos de todos los equipos
        const integrantes = equipo.integrantes.filter(
          i => i.id !== integrante.id
        );

        // Después lo agregamos al equipo que corresponda
        if (equipo.id === integrante.equipo_id) {
          integrantes.push(integrante);
        }

        return {
          ...equipo,
          integrantes
        };
      })
    );

    // Mantener actualizado el integrante seleccionado
    this.integranteSeleccionado.set(integrante);
  }


  abrirCrearEquipo() {
    this.modalCrearEquipo.set(true);
  }

  agregarEquipo(equipo: EquipoConIntegrantes) {
    this.equipos.update(lista => {
      const existe = lista.some(e => e.id === equipo.id);

      if (existe) {
        return lista.map(e =>
          e.id === equipo.id ? equipo : e
        );
      }

      return [...lista, equipo];
    });
  }

  async seleccionarEquipo(equipo: EquipoConIntegrantes) {
    const integrante = this.integranteSeleccionado();

    if (!integrante) return;

    try {
      this.guardandoAsignacion.set(true);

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

      this.integrantes.update(lista =>
        lista.map(i => i.id === integrante.id ? actualizado : i)
      );

      this.equipos.update(lista =>
        lista.map(e => ({
          ...e,
          integrantes: e.id === equipo.id
            ? [...e.integrantes.filter(i => i.id !== integrante.id), actualizado]
            : e.integrantes.filter(i => i.id !== integrante.id)
        }))
      );

      this.modalAsignarEquipo.set(false);
      this.integranteSeleccionado.set(null);

      this.notificacionesService.exito(
        'El integrante fue asignado correctamente.',
        '¡Equipo actualizado!'
      );

    } catch (error) {
      console.error(error);
      this.notificacionesService.error(
        'No se pudo asignar el integrante.',
        'Algo salió mal.'
      );
    } finally {
      this.guardandoAsignacion.set(false);
    }
  }






}
