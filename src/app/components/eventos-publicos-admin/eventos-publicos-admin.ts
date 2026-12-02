import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideImagePlus, LucidePencil, LucideTrash2 } from '@lucide/angular';
import { EventoPublico } from '../../entitys/evento-publico.interface';
import {
  EventosPublicosService,
  FOTO_MAX_BYTES,
  FOTO_TIPOS,
} from '../../services/eventos-publicos-service/eventos-publicos-service';
import { EncuadreFoto } from '../../shared/encuadre-foto/encuadre-foto';
import { estiloFoto } from '../../shared/utils/estilo-foto';

@Component({
  selector: 'app-eventos-publicos-admin',
  imports: [ReactiveFormsModule, DatePipe, LucideImagePlus, LucidePencil, LucideTrash2, EncuadreFoto],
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

  // null = se está creando uno nuevo; si no, el evento que se está editando
  editando = signal<EventoPublico | null>(null);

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

    this.limpiarPreview();
    this.foto.set(archivo);
    this.reiniciarEncuadre();
    // URL temporal del navegador para mostrar la foto antes de subirla
    this.preview.set(URL.createObjectURL(archivo));
  }

  editar(evento: EventoPublico) {
    this.limpiarFormulario();
    this.editando.set(evento);
    this.form.setValue({
      titulo: evento.titulo,
      descripcion: evento.descripcion,
      fecha: evento.fecha,
      horaInicio: evento.hora_inicio?.slice(0, 5) ?? '',
      fechaFin: evento.fecha_fin,
      horaFin: evento.hora_fin?.slice(0, 5) ?? '',
    });
    this.preview.set(evento.foto_url);
    this.posX.set(evento.foto_pos_x);
    this.posY.set(evento.foto_pos_y);
    this.zoom.set(evento.foto_zoom);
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

  esPasado(evento: EventoPublico): boolean {
    return new Date(evento.termina_en) <= new Date();
  }

  async guardar(fileInput: HTMLInputElement) {
    const editando = this.editando();
    const foto = this.foto();
    if (this.form.invalid || (!foto && !editando)) {
      this.form.markAllAsTouched();
      if (!foto && !editando) this.errorFoto.set('Elegí una foto para el evento.');
      return;
    }

    this.guardando.set(true);
    this.errorForm.set('');
    this.mensajeOk.set('');
    try {
      const v = this.form.getRawValue();
      const datos = {
        ...v,
        titulo: v.titulo.trim(),
        descripcion: v.descripcion.trim(),
        fotoPosX: this.posX(),
        fotoPosY: this.posY(),
        fotoZoom: this.zoom(),
      };
      if (editando) await this.service.actualizar(editando, datos, foto);
      else await this.service.crear(datos, foto!);

      this.limpiarFormulario();
      fileInput.value = '';
      this.mensajeOk.set(editando ? 'Cambios guardados.' : 'Evento publicado. Ya se ve en la página principal.');
      await this.cargar();
    } catch (e) {
      this.errorForm.set(e instanceof Error ? e.message : 'No se pudo guardar el evento.');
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
      // si justo se estaba editando ese evento, el formulario vuelve a "nuevo"
      if (this.editando()?.id === evento.id) this.limpiarFormulario();
      this.eventoAEliminar.set(null);
      await this.cargar();
    } catch {
      this.errorEliminar.set('No se pudo eliminar el evento. Intentá de nuevo.');
    } finally {
      this.eliminando.set(false);
    }
  }
}
