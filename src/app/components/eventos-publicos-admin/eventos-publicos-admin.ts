import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideImagePlus, LucideTrash2 } from '@lucide/angular';
import { EventoPublico } from '../../entitys/evento-publico.interface';
import {
  EventosPublicosService,
  FOTO_MAX_BYTES,
  FOTO_TIPOS,
} from '../../services/eventos-publicos-service/eventos-publicos-service';

@Component({
  selector: 'app-eventos-publicos-admin',
  imports: [ReactiveFormsModule, DatePipe, LucideImagePlus, LucideTrash2],
  templateUrl: './eventos-publicos-admin.html',
  styleUrl: './eventos-publicos-admin.css',
  host: { '(document:keydown.escape)': 'cancelarEliminar()' },
})
export class EventosPublicosAdmin implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private service = inject(EventosPublicosService);

  eventos = signal<EventoPublico[]>([]);
  cargando = signal(true);
  error = signal('');

  foto = signal<File | null>(null);
  preview = signal<string | null>(null);
  errorFoto = signal('');
  // En el cuadrado solo sobra foto en un sentido: 'y' si es más alta, 'x' si es más ancha, null si ya es cuadrada
  eje = signal<'x' | 'y' | null>(null);
  posicion = signal(50);
  guardando = signal(false);
  errorForm = signal('');
  publicado = signal(false);

  hayPasados = computed(() => this.eventos().some(e => this.esPasado(e)));
  confirmarPasados = signal(false);
  mensajePasados = signal('');

  eventoAEliminar = signal<EventoPublico | null>(null);
  eliminando = signal(false);
  errorEliminar = signal('');

  tiposAceptados = FOTO_TIPOS.join(',');

  // mismos límites que los check de supabase/sql/eventos_publicos.sql
  form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
    descripcion: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(600)]],
    fecha: ['', Validators.required],
    horaInicio: ['', Validators.required],
    fechaFin: ['', Validators.required],
    horaFin: ['', Validators.required],
  });

  // al elegir el día de inicio, el de fin arranca igual (la mayoría de los eventos son de un solo día)
  ajustarFechaFin() {
    const { fecha, fechaFin } = this.form.getRawValue();
    if (fecha && (!fechaFin || fechaFin < fecha)) this.form.controls.fechaFin.setValue(fecha);
  }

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
      this.eventos.set(await this.service.todos());
    } catch {
      this.error.set('No se pudieron cargar los eventos. ¿Ya corriste eventos_publicos.sql en Supabase?');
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
    this.eje.set(null);
    this.posicion.set(50);

    if (!archivo) return;
    if (!FOTO_TIPOS.includes(archivo.type)) {
      this.errorFoto.set('La foto tiene que ser JPG, PNG o WEBP.');
      input.value = '';
      return;
    }
    if (archivo.size > FOTO_MAX_BYTES) {
      this.errorFoto.set('La foto pesa más de 5 MB.');
      input.value = '';
      return;
    }

    this.foto.set(archivo);
    // URL temporal del navegador para mostrar la foto antes de subirla
    this.preview.set(URL.createObjectURL(archivo));
  }

  fotoCargada(img: HTMLImageElement) {
    const { naturalWidth: ancho, naturalHeight: alto } = img;
    this.eje.set(alto > ancho ? 'y' : ancho > alto ? 'x' : null);
  }

  objectPosition(x: number, y: number): string {
    return `${x}% ${y}%`;
  }

  posicionPreview(): string {
    const p = this.posicion();
    return this.eje() === 'x' ? this.objectPosition(p, 50) : this.objectPosition(50, p);
  }

  private limpiarPreview() {
    const url = this.preview();
    if (url) URL.revokeObjectURL(url);
    this.preview.set(null);
  }

  esPasado(evento: EventoPublico): boolean {
    return new Date(evento.termina_en) <= new Date();
  }

  async publicar(fileInput: HTMLInputElement) {
    const foto = this.foto();
    if (this.form.invalid || !foto) {
      this.form.markAllAsTouched();
      if (!foto) this.errorFoto.set('Elegí una foto para el evento.');
      return;
    }

    this.guardando.set(true);
    this.errorForm.set('');
    this.publicado.set(false);
    try {
      const { titulo, descripcion, fecha, horaInicio, fechaFin, horaFin } = this.form.getRawValue();
      const p = this.posicion();
      await this.service.crear({
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        fecha,
        horaInicio,
        fechaFin,
        horaFin,
        foto,
        fotoPosX: this.eje() === 'x' ? p : 50,
        fotoPosY: this.eje() === 'y' ? p : 50,
      });
      this.form.reset();
      this.foto.set(null);
      this.eje.set(null);
      this.posicion.set(50);
      this.limpiarPreview();
      fileInput.value = '';
      this.publicado.set(true);
      await this.cargar();
    } catch (e) {
      this.errorForm.set(e instanceof Error ? e.message : 'No se pudo publicar el evento.');
    } finally {
      this.guardando.set(false);
    }
  }

  pedirEliminar(evento: EventoPublico) {
    this.errorEliminar.set('');
    this.eventoAEliminar.set(evento);
  }

  cancelarEliminar() {
    if (this.eliminando()) return;
    this.eventoAEliminar.set(null);
    this.confirmarPasados.set(false);
  }

  pedirEliminarPasados() {
    this.errorEliminar.set('');
    this.mensajePasados.set('');
    this.confirmarPasados.set(true);
  }

  async eliminarPasados() {
    this.eliminando.set(true);
    this.errorEliminar.set('');
    try {
      const cantidad = await this.service.eliminarPasados();
      this.confirmarPasados.set(false);
      this.mensajePasados.set(cantidad === 1 ? 'Se borró 1 evento pasado.' : `Se borraron ${cantidad} eventos pasados.`);
      await this.cargar();
    } catch {
      this.errorEliminar.set('No se pudieron borrar los eventos pasados. Intentá de nuevo.');
    } finally {
      this.eliminando.set(false);
    }
  }

  async confirmarEliminar() {
    const evento = this.eventoAEliminar();
    if (!evento) return;

    this.eliminando.set(true);
    this.errorEliminar.set('');
    try {
      await this.service.eliminar(evento);
      this.eventoAEliminar.set(null);
      await this.cargar();
    } catch {
      this.errorEliminar.set('No se pudo eliminar el evento. Intentá de nuevo.');
    } finally {
      this.eliminando.set(false);
    }
  }
}
