import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideChevronDown, LucideMail, LucideMapPin, LucideMessageCircle } from '@lucide/angular';
import { ContactoService } from '../../services/contacto-service/contacto-service';
import { EventosPublicosService } from '../../services/eventos-publicos-service/eventos-publicos-service';
import { estiloFoto } from '../../shared/utils/estilo-foto';
import { EventoPublico } from '../../entitys/evento-publico.interface';
import { Reveal } from '../../shared/reveal/reveal';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

@Component({
  selector: 'app-home',
  imports: [RouterLink, ReactiveFormsModule, LucideMapPin, LucideChevronDown, LucideMail, LucideMessageCircle, Reveal],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  private fb = inject(FormBuilder);
  private contactoService = inject(ContactoService);
  private eventosService = inject(EventosPublicosService);

  eventos = signal<EventoPublico[]>([]);
  estiloFoto = estiloFoto;

  async ngOnInit() {
    try {
      this.eventos.set(await this.eventosService.proximos());
    } catch {
      // sin eventos la sección no se muestra: la portada sigue andando aunque falte la tabla
    }
  }

  // la fecha viene como 'YYYY-MM-DD'; se corta a mano para no depender de la zona horaria ni del locale
  dia(fecha: string) {
    return Number(fecha.slice(8, 10));
  }

  mes(fecha: string) {
    return MESES[Number(fecha.slice(5, 7)) - 1];
  }

  // "18:00 a 23:00", o "18:00 hasta el 7 dic 12:00" si dura más de un día; vacío en eventos sin horario
  horario(e: EventoPublico): string {
    if (!e.hora_inicio || !e.hora_fin) return '';
    const inicio = e.hora_inicio.slice(0, 5);
    const fin = e.hora_fin.slice(0, 5);
    if (e.fecha_fin === e.fecha) return `${inicio} a ${fin}`;
    return `${inicio} hasta el ${this.dia(e.fecha_fin)} ${this.mes(e.fecha_fin)} ${fin}`;
  }

  enviando = signal(false);
  enviado = signal(false);
  error = signal('');

  // mismos límites que los check de supabase/sql/contacto_mensajes.sql
  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    contacto: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(120)]],
    mensaje: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(1000)]],
  });

  async enviar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    this.error.set('');
    try {
      const { nombre, contacto, mensaje } = this.form.getRawValue();
      await this.contactoService.enviar({ nombre: nombre.trim(), contacto: contacto.trim(), mensaje: mensaje.trim() });
      this.form.reset();
      this.enviado.set(true);
    } catch {
      this.error.set('No se pudo enviar el mensaje. Probá de nuevo en un rato.');
    } finally {
      this.enviando.set(false);
    }
  }
}
