import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideChevronDown, LucideMail, LucideMapPin, LucideMessageCircle } from '@lucide/angular';
import { ContactoService } from '../../services/contacto-service/contacto-service';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ReactiveFormsModule, LucideMapPin, LucideChevronDown, LucideMail, LucideMessageCircle],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private fb = inject(FormBuilder);
  private contactoService = inject(ContactoService);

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
