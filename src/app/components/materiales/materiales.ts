import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  LucideDownload,
  LucideFileImage,
  LucideFileText,
  LucideLock,
  LucideTrash2,
  LucideUpload,
  LucideUsers,
  LucideX,
} from '@lucide/angular';
import { MaterialRama } from '../../entitys/material.interface';
import { NombreRama } from '../../entitys/usuario.interface';
import { AuthService } from '../../services/auth-service/auth-service';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';
import { ARCHIVO_MAX_BYTES, ARCHIVO_TIPOS, MaterialesService } from '../../services/materiales-service/materiales-service';

@Component({
  selector: 'app-materiales',
  imports: [
    ReactiveFormsModule,
    LucideDownload,
    LucideFileImage,
    LucideFileText,
    LucideLock,
    LucideTrash2,
    LucideUpload,
    LucideUsers,
    LucideX,
  ],
  templateUrl: './materiales.html',
  styleUrl: './materiales.css',
})
export class Materiales implements OnInit {
  readonly auth = inject(AuthService);
  private readonly service = inject(MaterialesService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly fb = inject(FormBuilder);

  materiales = signal<MaterialRama[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  error = signal('');
  errorArchivo = signal('');
  archivo = signal<File | null>(null);

  // Acción en curso por material (descarga o borrado) y confirmación inline de borrado.
  accionId = signal<string | null>(null);
  confirmandoId = signal<string | null>(null);

  puedeSubir = computed(() => this.auth.rol() === 'educador');
  puedeBorrarTodo = computed(() => this.auth.rol() === 'admin');
  rama = computed(() => this.auth.rama());
  ramaLabel = computed(() => {
    const rama = this.auth.rama();
    return rama ? rama.charAt(0).toUpperCase() + rama.slice(1) : '';
  });

  tiposAceptados = [...ARCHIVO_TIPOS, '.pdf', '.jpg', '.jpeg', '.png', '.webp'].join(',');

  form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    descripcion: ['', [Validators.maxLength(500)]],
    visibleProtagonistas: [false],
  });

  ngOnInit() {
    void this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.materiales.set(await this.service.listar(this.auth.rama(), this.auth.rol()));
    } catch {
      this.error.set('No se pudieron cargar los materiales. ¿Ya corriste materiales_rama.sql en Supabase?');
    } finally {
      this.cargando.set(false);
    }
  }

  elegirArchivo(event: Event) {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null;
    this.archivo.set(null);
    this.errorArchivo.set('');

    if (!archivo) return;
    if (!this.service.mimeDelArchivo(archivo)) {
      this.errorArchivo.set('El archivo tiene que ser PDF, JPG, PNG o WEBP.');
      input.value = '';
      return;
    }
    if (archivo.size > ARCHIVO_MAX_BYTES) {
      this.errorArchivo.set('El archivo pesa más de 10 MB.');
      input.value = '';
      return;
    }

    this.archivo.set(archivo);
  }

  async subir(fileInput: HTMLInputElement) {
    const archivo = this.archivo();
    const rama = this.rama();

    if (this.form.invalid || !archivo) {
      this.form.markAllAsTouched();
      if (!archivo) this.errorArchivo.set('Elegí un archivo para subir.');
      return;
    }
    if (!rama || !['manada', 'unidad', 'caminantes', 'rover'].includes(rama)) {
      this.error.set('Tu usuario no tiene una rama válida asignada.');
      return;
    }

    this.guardando.set(true);
    this.error.set('');
    try {
      const { titulo, descripcion, visibleProtagonistas } = this.form.getRawValue();
      await this.service.subir({
        rama: rama as NombreRama,
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        archivo,
        visibleProtagonistas,
      });

      this.form.reset({ titulo: '', descripcion: '', visibleProtagonistas: false });
      this.archivo.set(null);
      fileInput.value = '';
      this.notificaciones.exito('El material ya está disponible en la sección.', '¡Material subido!');
      await this.cargar();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo subir el material. Intentá de nuevo.');
    } finally {
      this.guardando.set(false);
    }
  }

  async descargar(material: MaterialRama) {
    this.accionId.set(material.id);
    try {
      await this.service.descargar(material);
    } catch {
      this.notificaciones.error('No se pudo descargar el archivo. Intentá de nuevo.');
    } finally {
      this.accionId.set(null);
    }
  }

  pedirBorrar(material: MaterialRama) {
    this.confirmandoId.update(id => (id === material.id ? null : material.id));
  }

  puedeBorrar(material: MaterialRama) {
    return this.puedeBorrarTodo() || material.creado_por === this.auth.idUsuario();
  }

  async borrar(material: MaterialRama) {
    this.accionId.set(material.id);
    this.error.set('');
    try {
      await this.service.eliminar(material);
      this.confirmandoId.set(null);
      this.notificaciones.exito('El material se borró correctamente.', 'Material eliminado');
      await this.cargar();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo borrar el material.');
    } finally {
      this.accionId.set(null);
    }
  }

  esImagen(material: MaterialRama) {
    return material.mime_type.startsWith('image/');
  }

  tamano(bytes: number) {
    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
}
