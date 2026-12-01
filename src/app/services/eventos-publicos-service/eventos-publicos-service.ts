import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { EventoPublico } from '../../entitys/evento-publico.interface';

const BUCKET = 'eventos-publicos';
export const FOTO_MAX_BYTES = 5 * 1024 * 1024;   // mismo límite que el bucket en eventos_publicos.sql
export const FOTO_TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

@Injectable({
  providedIn: 'root',
})
export class EventosPublicosService {
  private supabaseService = inject(SupabaseService);

  // Fecha local en 'YYYY-MM-DD': toISOString() la pasa a UTC y a la noche daría el día siguiente.
  private hoy(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async proximos(limite = 3): Promise<EventoPublico[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .select('*')
      .gte('fecha', this.hoy())
      .order('fecha', { ascending: true })
      .limit(limite);

    if (error) throw error;
    return (data ?? []) as EventoPublico[];
  }

  async todos(): Promise<EventoPublico[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .select('*')
      .order('fecha', { ascending: false });

    if (error) throw error;
    return (data ?? []) as EventoPublico[];
  }

  async crear(evento: { titulo: string; descripcion: string; fecha: string; foto: File }): Promise<void> {
    if (!FOTO_TIPOS.includes(evento.foto.type)) throw new Error('La foto tiene que ser JPG, PNG o WEBP.');
    if (evento.foto.size > FOTO_MAX_BYTES) throw new Error('La foto pesa más de 5 MB.');

    const storage = this.supabaseService.supabase.storage.from(BUCKET);
    const extension = evento.foto.type.split('/')[1];
    const path = `${crypto.randomUUID()}.${extension}`;

    const subida = await storage.upload(path, evento.foto, { contentType: evento.foto.type });
    if (subida.error) throw subida.error;

    const { error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .insert({
        titulo: evento.titulo,
        descripcion: evento.descripcion,
        fecha: evento.fecha,
        foto_url: storage.getPublicUrl(path).data.publicUrl,
        foto_path: path,
      });

    if (error) {
      // si no se guardó el evento, la foto quedaría huérfana en el bucket
      await storage.remove([path]);
      throw error;
    }
  }

  async eliminar(evento: EventoPublico): Promise<void> {
    // el .select() devuelve lo borrado: si RLS lo bloquea no hay error, solo viene vacío
    const { data, error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .delete()
      .eq('id', evento.id)
      .select('id');

    if (error) throw error;
    if (!data?.length) throw new Error('No se borró el evento (¿falta permiso en Supabase?).');

    // best-effort: el evento ya no se ve aunque falle el borrado de la foto
    if (evento.foto_path) {
      await this.supabaseService.supabase.storage.from(BUCKET).remove([evento.foto_path]);
    }
  }

  // Borra todos los eventos con fecha anterior a hoy, con sus fotos. Devuelve cuántos borró.
  async eliminarPasados(): Promise<number> {
    const { data, error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .delete()
      .lt('fecha', this.hoy())
      .select('foto_path');

    if (error) throw error;

    const fotos = (data ?? []).map(e => e.foto_path).filter((p): p is string => !!p);
    if (fotos.length) {
      await this.supabaseService.supabase.storage.from(BUCKET).remove(fotos);
    }
    return data?.length ?? 0;
  }
}
