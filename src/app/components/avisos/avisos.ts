import { Component, computed, inject, signal } from '@angular/core';
import { Aviso } from '../../entitys/avisos.interface';
import { AvisosService } from '../../services/avisos-services/avisos-service';
import { AuthService } from '../../services/auth-service/auth-service';
import { LucideHeart, LucideMegaphone, LucidePlus, LucideTrash2, LucideX } from '@lucide/angular';
import { DatePipe, NgClass } from '@angular/common';

@Component({
  selector: 'app-avisos',
  imports: [LucideMegaphone, LucideHeart, NgClass, DatePipe, LucideX, LucidePlus, LucideTrash2],
  templateUrl: './avisos.html',
  styleUrl: './avisos.css',
  host: { '(document:keydown.escape)': 'cerrar(); cerrarForm(); cancelarEliminar()' },
})
export class Avisos {
  avisos = signal<Aviso[]>([]);
  avisosServices = inject(AvisosService);
  authService = inject(AuthService);
  avisoSeleccionado = signal<Aviso | null>(null);

  esAdmin = computed(() => this.authService.rol() === 'admin');

  ramas = ['manada', 'unidad', 'caminantes', 'rover'];

  formAbierto = signal(false);
  guardando = signal(false);
  errorForm = signal('');

  titulo = signal('');
  texto = signal('');
  rama = signal('');            // '' = todo el grupo
  importante = signal(false);

  avisoAEliminar = signal<Aviso | null>(null);
  eliminando = signal(false);
  errorEliminar = signal('');

  formValido = computed(() => this.titulo().trim() !== '' && this.texto().trim() !== '')



  error = signal('');
  cargando = signal(true);

  ngOnInit() {
    this.cargarAvisos();
  }

  esLargo(aviso: Aviso): boolean {
    return aviso.texto.length > 140;
  }

  abrir(aviso: Aviso) {
    this.avisoSeleccionado.set(aviso);
  }

  cerrar() {
    this.avisoSeleccionado.set(null);
  }


  abrirForm() {
    this.formAbierto.set(true);
  }

  cerrarForm() {
    this.formAbierto.set(false);
    this.errorForm.set('');
    this.titulo.set('');
    this.texto.set('');
    this.rama.set('');
    this.importante.set(false);
  }

  async guardar() {
    if (!this.formValido() || this.guardando()) return;

    this.guardando.set(true);
    this.errorForm.set('');

    try {
      await this.avisosServices.crearAviso({
        titulo: this.titulo().trim(),
        texto: this.texto().trim(),
        // '' del formulario se convierte en null: null = aviso para todo el grupo.
        rama: this.rama() || null,
        importante: this.importante(),
      });
      this.cerrarForm();
      await this.cargarAvisos();
    } catch (error) {
      this.errorForm.set('No se pudo guardar el aviso.');
    } finally {
      this.guardando.set(false);
    }
  }
  pedirEliminar(aviso: Aviso) {
    this.errorEliminar.set('');
    this.avisoAEliminar.set(aviso);
  }

  cancelarEliminar() {
    if (this.eliminando()) return;
    this.avisoAEliminar.set(null);
  }

  async confirmarEliminar() {
    const aviso = this.avisoAEliminar();
    if (!aviso) return;

    this.eliminando.set(true);
    this.errorEliminar.set('');
    try {
      await this.avisosServices.eliminarAviso(aviso.id);
      this.avisoAEliminar.set(null);
      await this.cargarAvisos();
    } catch {
      this.errorEliminar.set('No se pudo eliminar el aviso. Intentá de nuevo.');
    } finally {
      this.eliminando.set(false);
    }
  }

  async cargarAvisos() {
    this.cargando.set(true);
    this.error.set('');

    try {
      const rama = this.authService.rama();
      // El servicio trae los generales (rama null) + los de la rama del usuario.
      const avisos = await this.avisosServices.cargarAvisos(rama);
      this.avisos.set(avisos);
    } catch (error) {
      this.error.set('No se pudieron cargar los avisos.');
    } finally {
      this.cargando.set(false);
    }
  }
}

