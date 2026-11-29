import { Component, inject, signal } from '@angular/core';
import { LucideCrown, LucideShieldCheck, LucideUsers } from '@lucide/angular';
import { RamaService } from '../../services/rama-service/rama-service';
import { AuthService } from '../../services/auth-service/auth-service';
import { MiEquipoInfo, RolEquipo } from '../../entitys/rama.interface';

@Component({
  selector: 'app-mi-equipo',
  imports: [LucideCrown, LucideShieldCheck, LucideUsers],
  templateUrl: './mi-equipo.html',
  styleUrl: './mi-equipo.css',
})
export class MiEquipo {
  private ramaService = inject(RamaService);
  private auth = inject(AuthService);

  equipo = signal<MiEquipoInfo | null>(null);
  cargando = signal(true);
  error = signal('');

  constructor() {
    this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');

    try {
      this.equipo.set(await this.ramaService.miEquipo());
    } catch {
      // Si no se corrió mi_equipo.sql en Supabase, el resto del panel sigue andando.
      this.error.set('No se pudo cargar tu equipo. Intentá de nuevo más tarde.');
    } finally {
      this.cargando.set(false);
    }
  }

  esYo(id: string): boolean {
    return id === this.auth.idUsuario();
  }

  etiquetaRol(rol: RolEquipo): string {
    if (rol === 'guia') return 'Guía';
    if (rol === 'subguia') return 'Subguía';
    return 'Integrante';
  }

  iniciales(nombre: string, apellido: string): string {
    return `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase();
  }
}
