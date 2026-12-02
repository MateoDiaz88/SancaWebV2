import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { EventoPublico } from '../../entitys/evento-publico.interface';

const BUCKET = 'eventos-publicos';
export const FOTO_MAX_BYTES = 5 * 1024 * 1024;   // mismo límite que el bucket en eventos_publicos.sql
export const FOTO_TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

// Estilo del <img> cuadrado (con object-fit: cover y el contenedor con overflow: hidden).
// El zoom se ancla en el mismo punto que la posición: con x = 0 se agranda desde el borde izquierdo, etc.
export function estiloFoto(x: number, y: number, zoom: number) {
  return {
    'object-position': `${x}% ${y}%`,
    'transform-origin': `${x}% ${y}%`,
    transform: `scale(${zoom / 100})`,
  };
}

@Injectable({
  providedIn: 'root',
})
export class EventosPublicosService {
  private supabaseService = inject(SupabaseService);

  // los que todavía no terminaron (incluye los que están pasando ahora)
  async proximos(limite = 3): Promise<EventoPublico[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .select('*')
      .gt('termina_en', new Date().toISOString())
      .order('fecha', { ascending: true })
      .order('hora_inicio', { ascending: true })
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

  async crear(evento: {
    titulo: string;
    descripcion: string;
    fecha: string;
    horaInicio: string;   // 'HH:MM'
    fechaFin: string;
    horaFin: string;
    foto: File;
    fotoPosX: number;
    fotoPosY: number;
    fotoZoom: number;
  }): Promise<void> {
    if (!FOTO_TIPOS.includes(evento.foto.type)) throw new Error('La foto tiene que ser JPG, PNG o WEBP.');
    if (evento.foto.size > FOTO_MAX_BYTES) throw new Error('La foto pesa más de 5 MB.');

    // sin zona en el texto, new Date lo toma en la hora local del navegador (Argentina)
    const empieza = new Date(`${evento.fecha}T${evento.horaInicio}`);
    const termina = new Date(`${evento.fechaFin}T${evento.horaFin}`);
    if (!(termina > empieza)) throw new Error('El evento tiene que terminar después de empezar.');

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
        hora_inicio: evento.horaInicio,
        fecha_fin: evento.fechaFin,
        hora_fin: evento.horaFin,
        termina_en: termina.toISOString(),
        foto_url: storage.getPublicUrl(path).data.publicUrl,
        foto_path: path,
        foto_pos_x: evento.fotoPosX,
        foto_pos_y: evento.fotoPosY,
        foto_zoom: evento.fotoZoom,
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

  // Borra todos los eventos que ya terminaron, con sus fotos. Devuelve cuántos borró.
  async eliminarPasados(): Promise<number> {
    const { data, error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .delete()
      .lte('termina_en', new Date().toISOString())
      .select('foto_path');

    if (error) throw error;

    const fotos = (data ?? []).map(e => e.foto_path).filter((p): p is string => !!p);
    if (fotos.length) {
      await this.supabaseService.supabase.storage.from(BUCKET).remove(fotos);
    }
    return data?.length ?? 0;
  }
}
