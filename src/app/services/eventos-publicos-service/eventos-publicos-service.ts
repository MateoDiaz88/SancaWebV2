import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { EventoPublico } from '../../entitys/evento-publico.interface';

const BUCKET = 'eventos-publicos';
export const FOTO_MAX_BYTES = 5 * 1024 * 1024;   // mismo límite que el bucket en eventos_publicos.sql
export const FOTO_TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

export interface DatosEvento {
  titulo: string;
  descripcion: string;
  fecha: string;
  horaInicio: string;   // 'HH:MM'
  fechaFin: string;
  horaFin: string;
  fotoPosX: number;
  fotoPosY: number;
  fotoZoom: number;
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

  async crear(datos: DatosEvento, foto: File): Promise<void> {
    const fila = this.fila(datos);
    const subida = await this.subirFoto(foto);

    const { error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .insert({ ...fila, ...subida });

    if (error) {
      // si no se guardó el evento, la foto quedaría huérfana en el bucket
      await this.storage().remove([subida.foto_path]);
      throw error;
    }
  }

  // fotoNueva null = se queda la foto que tenía (solo cambian los datos o el encuadre)
  async actualizar(evento: EventoPublico, datos: DatosEvento, fotoNueva: File | null): Promise<void> {
    const fila = this.fila(datos);
    const subida = fotoNueva ? await this.subirFoto(fotoNueva) : null;

    // el .select() devuelve lo cambiado: si RLS lo bloquea no hay error, solo viene vacío
    const { data, error } = await this.supabaseService.supabase
      .from('eventos_publicos')
      .update({ ...fila, ...subida })
      .eq('id', evento.id)
      .select('id');

    if (error || !data?.length) {
      if (subida) await this.storage().remove([subida.foto_path]);
      throw error ?? new Error('No se guardaron los cambios (¿corriste eventos_publicos_v2.sql en Supabase?).');
    }

    // best-effort: la foto vieja ya no la usa nadie
    if (subida && evento.foto_path) await this.storage().remove([evento.foto_path]);
  }

  private storage() {
    return this.supabaseService.supabase.storage.from(BUCKET);
  }

  // datos del formulario -> columnas de la tabla, con la validación de fechas
  private fila(d: DatosEvento) {
    // sin zona en el texto, new Date lo toma en la hora local del navegador (Argentina)
    const empieza = new Date(`${d.fecha}T${d.horaInicio}`);
    const termina = new Date(`${d.fechaFin}T${d.horaFin}`);
    if (!(termina > empieza)) throw new Error('El evento tiene que terminar después de empezar.');

    return {
      titulo: d.titulo,
      descripcion: d.descripcion,
      fecha: d.fecha,
      hora_inicio: d.horaInicio,
      fecha_fin: d.fechaFin,
      hora_fin: d.horaFin,
      termina_en: termina.toISOString(),
      foto_pos_x: d.fotoPosX,
      foto_pos_y: d.fotoPosY,
      foto_zoom: d.fotoZoom,
    };
  }

  private async subirFoto(foto: File) {
    if (!FOTO_TIPOS.includes(foto.type)) throw new Error('La foto tiene que ser JPG, PNG o WEBP.');
    if (foto.size > FOTO_MAX_BYTES) throw new Error('La foto pesa más de 5 MB.');

    const path = `${crypto.randomUUID()}.${foto.type.split('/')[1]}`;
    const { error } = await this.storage().upload(path, foto, { contentType: foto.type });
    if (error) throw error;
    return { foto_url: this.storage().getPublicUrl(path).data.publicUrl, foto_path: path };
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
