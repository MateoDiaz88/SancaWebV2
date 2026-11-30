import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { Aviso } from '../../entitys/avisos.interface';
import { PushService } from '../push-service/push-service';

@Injectable({
  providedIn: 'root',
})
export class AvisosService {
  supabaseService = inject(SupabaseService);
  private pushService = inject(PushService);


  async cargarAvisos(rama: string | null): Promise<Aviso[]> {
    let query = this.supabaseService.supabase
      .from('avisos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(3);

    // avisos generales + los de su rama
    if (rama) {
      query = query.or(`rama.is.null,rama.eq.${rama}`);
    } else {
      query = query.is('rama', null);
    }

    const { data, error } = await query;

    if (error) throw error;

    return (data ?? []) as Aviso[];
  }


  async crearAviso(aviso: {
    titulo: string;
    texto: string;
    rama: string | null;
    importante: boolean;
  }): Promise<void> {
    const { error } = await this.supabaseService.supabase
      .from('avisos')
      .insert(aviso);

    if (error) throw error;

    // Push best-effort: el aviso ya quedó guardado, un fallo del envío no lo deshace.
    void this.pushService.enviar({
      titulo: aviso.importante ? `Importante: ${aviso.titulo}` : aviso.titulo,
      cuerpo: aviso.texto,
      rama: aviso.rama,
    }).catch(() => {});
  }


  async eliminarAviso(id: string): Promise<void> {
    // el .select() devuelve lo borrado: si RLS lo bloquea no hay error, solo viene vacío
    const { data, error } = await this.supabaseService.supabase
      .from('avisos')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) throw error;
    if (!data?.length) throw new Error('No se borró el aviso (¿falta permiso en Supabase?).');
  }
}
