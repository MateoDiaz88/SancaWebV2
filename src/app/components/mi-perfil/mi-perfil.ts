import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { LucideEye, LucideEyeClosed } from '@lucide/angular';
import { AuthService } from '../../services/auth-service/auth-service';
import { UsuariosService } from '../../services/usuarios-service/usuarios-service';
import { NotificacionService } from '../../services/notificacion-service/notificacion-service';
import { PushToggle } from '../push-toggle/push-toggle';

// las dos contraseñas nuevas tienen que coincidir
const coinciden = (g: AbstractControl): ValidationErrors | null =>
  g.get('passwordNueva')!.value === g.get('passwordRepetir')!.value ? null : { noCoinciden: true };

@Component({
  selector: 'app-mi-perfil',
  imports: [ReactiveFormsModule, LucideEye, LucideEyeClosed, PushToggle],
  templateUrl: './mi-perfil.html',
  styleUrl: './mi-perfil.css',
})
export class MiPerfil {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private usuariosService = inject(UsuariosService);
  private notificacion = inject(NotificacionService);

  emailOriginal = signal('');
  guardando = signal(false);
  error = signal('');
  verPasswords = signal(false);

  form = this.fb.nonNullable.group({
    nombre: [this.authService.nombre() ?? '', [Validators.required, Validators.maxLength(60)]],
    apellido: [this.authService.apellido() ?? '', [Validators.required, Validators.maxLength(60)]],
    email: ['', [Validators.required, Validators.email]],
    passwordNueva: ['', Validators.minLength(6)],
    passwordRepetir: [''],
    passwordActual: [''],
  }, { validators: coinciden });

  // el form como signal, para que los computed se actualicen mientras se escribe
  private valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  // la contraseña actual solo se pide si cambia el correo o la contraseña
  pideActual = computed(() => {
    const v = this.valores();
    return !!v.passwordNueva || (v.email ?? '').trim().toLowerCase() !== this.emailOriginal().toLowerCase();
  });

  get c() { return this.form.controls; }

  constructor() {
    // el correo no está en AuthService: se lee de la sesión
    this.authService.supabase.auth.getUser().then(({ data }) => {
      const email = data.user?.email ?? '';
      this.emailOriginal.set(email);
      this.form.controls.email.setValue(email);
      this.form.markAsPristine();
    });
  }

  async guardar() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    if (this.pideActual() && !this.c.passwordActual.value) {
      this.c.passwordActual.markAsTouched();
      this.error.set('Para cambiar el correo o la contraseña, ingresá tu contraseña actual.');
      return;
    }

    const v = this.form.getRawValue();
    this.guardando.set(true);
    this.error.set('');
    try {
      const r = await this.usuariosService.actualizarMiPerfil({
        nombre: v.nombre,
        apellido: v.apellido,
        email: v.email,
        passwordNueva: v.passwordNueva,
        passwordActual: this.pideActual() ? v.passwordActual : '',
      });

      // el saludo del inicio y el resto del panel leen nombre/apellido de AuthService
      this.authService.nombre.set(r.nombre);
      this.authService.apellido.set(r.apellido);
      this.emailOriginal.set(r.email);
      this.form.reset({ nombre: r.nombre, apellido: r.apellido, email: r.email, passwordNueva: '', passwordRepetir: '', passwordActual: '' });

      this.notificacion.exito('Tus datos se guardaron correctamente.', '¡Perfil actualizado!');
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'No se pudieron guardar los cambios.');
    } finally {
      this.guardando.set(false);
    }
  }
}
