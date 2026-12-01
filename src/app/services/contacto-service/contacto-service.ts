import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';

@Injectable({
  providedIn: 'root',
})
export class ContactoService {
  private supabaseService = inject(SupabaseService);

  async enviar(mensaje: { nombre: string; contacto: string; mensaje: string }): Promise<void> {
    // sin .select(): el que manda no tiene permiso de lectura sobre la tabla
    const { error } = await this.supabaseService.supabase
      .from('contacto_mensajes')
      .insert(mensaje);

    if (error) throw error;
  }
}
