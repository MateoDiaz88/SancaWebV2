import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideImagePlus, LucideMilestone, LucideTrash2 } from '@lucide/angular';
import { HitoHistoria } from '../../entitys/hito-historia.interface';
import {
  HistoriaService,
  HISTORIA_FOTO_MAX_BYTES,
  HISTORIA_FOTO_TIPOS,
} from '../../services/historia-service/historia-service';

@Component({
  selector: 'app-historia-admin',
  imports: [ReactiveFormsModule, DatePipe, LucideImagePlus, LucideMilestone, LucideTrash2],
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

  foto = signal<File | null>(null);
  preview = signal<string | null>(null);
  errorFoto = signal('');
  guardando = signal(false);
  errorForm = signal('');
  creado = signal(false);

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
    this.limpiarPreview();
    this.foto.set(null);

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

    this.foto.set(archivo);
    // URL temporal del navegador para mostrar la foto antes de subirla
    this.preview.set(URL.createObjectURL(archivo));
  }

  quitarFoto(input: HTMLInputElement) {
    this.foto.set(null);
    this.errorFoto.set('');
    this.limpiarPreview();
    input.value = '';
  }

  private limpiarPreview() {
    const url = this.preview();
    if (url) URL.revokeObjectURL(url);
    this.preview.set(null);
  }

  async agregar(fileInput: HTMLInputElement) {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    this.errorForm.set('');
    this.creado.set(false);
    try {
      const { titulo, fecha, descripcion } = this.form.getRawValue();
      await this.service.crear({
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        fecha,
        foto: this.foto(),
      });
      this.form.reset();
      this.foto.set(null);
      this.limpiarPreview();
      fileInput.value = '';
      this.creado.set(true);
      await this.cargar();
    } catch (e) {
      this.errorForm.set(e instanceof Error ? e.message : 'No se pudo agregar el hito.');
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
      this.hitoAEliminar.set(null);
      await this.cargar();
    } catch {
      this.errorEliminar.set('No se pudo eliminar el hito. Intentá de nuevo.');
    } finally {
      this.eliminando.set(false);
    }
  }
}
