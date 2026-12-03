import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideCompass } from '@lucide/angular';
import { AuthService } from '../../services/auth-service/auth-service';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, LucideArrowLeft, LucideCompass],
  templateUrl: './not-found.html',
  styleUrl: './not-found.css',
})
export class NotFound {
  private authService = inject(AuthService);

  readonly autenticado = this.authService.usuarioLogueado;

  // Si ya tiene sesión, le ofrecemos el atajo al panel que le corresponde.
  readonly panel = computed(() =>
    this.authService.rol() === 'admin' ? '/admin' : '/app',
  );
}
