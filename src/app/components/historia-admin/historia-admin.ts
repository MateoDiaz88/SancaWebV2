import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideImagePlus, LucideMilestone, LucidePencil, LucideTrash2 } from '@lucide/angular';
import { HitoHistoria } from '../../entitys/hito-historia.interface';
import {
  HistoriaService,
  HISTORIA_FOTO_MAX_BYTES,
  HISTORIA_FOTO_TIPOS,
} from '../../services/historia-service/historia-service';
import { EncuadreFoto } from '../../shared/encuadre-foto/encuadre-foto';
import { estiloFoto } from '../../shared/utils/estilo-foto';

@Component({
  selector: 'app-historia-admin',
  imports: [ReactiveFormsModule, DatePipe, LucideImagePlus, LucideMilestone, LucidePencil, LucideTrash2, EncuadreFoto],
  templateUrl: './historia-admin.html',
  styleUrl: './historia-admin.css',
  host: { '(document:keydown.escape)': 'cancelarEliminar()' },
})
export class HistoriaAdmin implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private service = inject(HistoriaService);

  hitos = signal<HitoHistoria[]>([]);
  cargando = signal(true);
  error = signal('');

  // null = se está creando uno nuevo; si no, el hito que se está editando
  editando = signal<HitoHistoria | null>(null);

  foto = signal<File | null>(null);
  preview = signal<string | null>(null);
  errorFoto = signal('');
  posX = signal(50);
  posY = signal(50);
  zoom = signal(100);
  estiloPreview = computed(() => estiloFoto(this.posX(), this.posY(), this.zoom()));
  estiloFoto = estiloFoto;
  guardando = signal(false);
  errorForm = signal('');
  mensajeOk = signal('');

  hitoAEliminar = signal<HitoHistoria | null>(null);
  eliminando = signal(false);
  errorEliminar = signal('');

  tiposAceptados = HISTORIA_FOTO_TIPOS.join(',');

  // mismos límites que los check de supabase/sql/historia.sql
  form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
    fecha: ['', Validators.required],
    descripcion: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(600)]],
  });

  ngOnInit() {
    this.cargar();
  }

  ngOnDestroy() {
    this.limpiarPreview();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.hitos.set(await this.service.todos());
    } catch {
      this.error.set('No se pudieron cargar los hitos. ¿Ya corriste historia.sql en Supabase?');
    } finally {
      this.cargando.set(false);
    }
  }

  elegirFoto(event: Event) {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null;
    this.errorFoto.set('');
    if (!archivo) return;

    if (!HISTORIA_FOTO_TIPOS.includes(archivo.type)) {
      this.errorFoto.set('La foto tiene que ser JPG, PNG o WEBP.');
      input.value = '';
      return;
    }
    if (archivo.size > HISTORIA_FOTO_MAX_BYTES) {
      this.errorFoto.set('La foto pesa más de 5 MB.');
      input.value = '';
      return;
    }

    this.limpiarPreview();
    this.foto.set(archivo);
    this.reiniciarEncuadre();
    // URL temporal del navegador para mostrar la foto antes de subirla
    this.preview.set(URL.createObjectURL(archivo));
  }

  quitarFoto(input: HTMLInputElement) {
    this.foto.set(null);
    this.errorFoto.set('');
    this.limpiarPreview();
    this.reiniciarEncuadre();
    input.value = '';
  }

  editar(hito: HitoHistoria) {
    this.limpiarFormulario();
    this.editando.set(hito);
    this.form.setValue({ titulo: hito.titulo, fecha: hito.fecha, descripcion: hito.descripcion });
    this.preview.set(hito.foto_url);
    this.posX.set(hito.foto_pos_x);
    this.posY.set(hito.foto_pos_y);
    this.zoom.set(hito.foto_zoom);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarEdicion(fileInput: HTMLInputElement) {
    this.limpiarFormulario();
    fileInput.value = '';
  }

  private limpiarFormulario() {
    this.editando.set(null);
    this.form.reset();
    this.foto.set(null);
    this.limpiarPreview();
    this.reiniciarEncuadre();
    this.errorFoto.set('');
    this.errorForm.set('');
    this.mensajeOk.set('');
  }

  private reiniciarEncuadre() {
    this.posX.set(50);
    this.posY.set(50);
    this.zoom.set(100);
  }

  private limpiarPreview() {
    const url = this.preview();
    // solo las URL temporales (blob:) se liberan; la de una foto ya subida es de Supabase
    if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
    this.preview.set(null);
  }

  async guardar(fileInput: HTMLInputElement) {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const editando = this.editando();
    this.guardando.set(true);
    this.errorForm.set('');
    this.mensajeOk.set('');
    try {
      const v = this.form.getRawValue();
      const datos = {
        titulo: v.titulo.trim(),
        descripcion: v.descripcion.trim(),
        fecha: v.fecha,
        fotoPosX: this.posX(),
        fotoPosY: this.posY(),
        fotoZoom: this.zoom(),
      };

      if (editando) {
        // foto nueva elegida -> la reemplaza; sin vista previa -> la sacaron; si no, queda la que estaba
        const foto = this.foto() ?? (this.preview() ? 'mantener' : null);
        await this.service.actualizar(editando, datos, foto);
      } else {
        await this.service.crear(datos, this.foto());
      }

      this.limpiarFormulario();
      fileInput.value = '';
      this.mensajeOk.set(editando ? 'Cambios guardados.' : 'Hito agregado. Ya se ve en la línea de tiempo.');
      await this.cargar();
    } catch (e) {
      this.errorForm.set(e instanceof Error ? e.message : 'No se pudo guardar el hito.');
    } finally {
      this.guardando.set(false);
    }
  }

  pedirEliminar(hito: HitoHistoria) {
    this.errorEliminar.set('');
    this.hitoAEliminar.set(hito);
  }

  cancelarEliminar() {
    if (this.eliminando()) return;
    this.hitoAEliminar.set(null);
  }

  async confirmarEliminar() {
    const hito = this.hitoAEliminar();
    if (!hito) return;

    this.eliminando.set(true);
    this.errorEliminar.set('');
    try {
      await this.service.eliminar(hito);
      // si justo se estaba editando ese hito, el formulario vuelve a "nuevo"
      if (this.editando()?.id === hito.id) this.limpiarFormulario();
      this.hitoAEliminar.set(null);
      await this.cargar();
    } catch {
      this.errorEliminar.set('No se pudo eliminar el hito. Intentá de nuevo.');
    } finally {
      this.eliminando.set(false);
    }
  }
}
