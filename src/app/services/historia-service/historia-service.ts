import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { HitoHistoria } from '../../entitys/hito-historia.interface';

const BUCKET = 'historia';
export const HISTORIA_FOTO_MAX_BYTES = 5 * 1024 * 1024;   // mismo límite que el bucket en historia.sql
export const HISTORIA_FOTO_TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

export interface DatosHito {
  titulo: string;
  descripcion: string;
  fecha: string;
  fotoPosX: number;
  fotoPosY: number;
  fotoZoom: number;
}

@Injectable({
  providedIn: 'root',
})
export class HistoriaService {
  private supabaseService = inject(SupabaseService);

  // Del más viejo al más nuevo: la línea de tiempo arranca en la fundación del grupo.
  async todos(): Promise<HitoHistoria[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('historia')
      .select('*')
      .order('fecha', { ascending: true })
      .order('creado_en', { ascending: true });

    if (error) throw error;
    return (data ?? []) as HitoHistoria[];
  }

  // La foto es opcional: un hito puede ser solo texto.
  async crear(datos: DatosHito, foto: File | null): Promise<void> {
    const subida = foto ? await this.subirFoto(foto) : null;

    const { error } = await this.supabaseService.supabase
      .from('historia')
      .insert({ ...this.fila(datos), ...subida });

    if (error) {
      // si no se guardó el hito, la foto quedaría huérfana en el bucket
      if (subida) await this.storage().remove([subida.foto_path]);
      throw error;
    }
  }

  // foto: 'mantener' deja la que tenía, null la saca, un File la reemplaza
  async actualizar(hito: HitoHistoria, datos: DatosHito, foto: File | null | 'mantener'): Promise<void> {
    const subida = foto instanceof File ? await this.subirFoto(foto) : null;
    const cambioFoto = foto !== 'mantener';

    // el .select() devuelve lo cambiado: si RLS lo bloquea no hay error, solo viene vacío
    const { data, error } = await this.supabaseService.supabase
      .from('historia')
      .update({
        ...this.fila(datos),
        ...(cambioFoto ? (subida ?? { foto_url: null, foto_path: null }) : {}),
      })
      .eq('id', hito.id)
      .select('id');

    if (error || !data?.length) {
      if (subida) await this.storage().remove([subida.foto_path]);
      throw error ?? new Error('No se guardaron los cambios (¿corriste historia_v2.sql en Supabase?).');
    }

    // best-effort: la foto vieja ya no la usa nadie
    if (cambioFoto && hito.foto_path) await this.storage().remove([hito.foto_path]);
  }

  private storage() {
    return this.supabaseService.supabase.storage.from(BUCKET);
  }

  private fila(d: DatosHito) {
    return {
      titulo: d.titulo,
      descripcion: d.descripcion,
      fecha: d.fecha,
      foto_pos_x: d.fotoPosX,
      foto_pos_y: d.fotoPosY,
      foto_zoom: d.fotoZoom,
    };
  }

  private async subirFoto(foto: File) {
    if (!HISTORIA_FOTO_TIPOS.includes(foto.type)) throw new Error('La foto tiene que ser JPG, PNG o WEBP.');
    if (foto.size > HISTORIA_FOTO_MAX_BYTES) throw new Error('La foto pesa más de 5 MB.');

    const path = `${crypto.randomUUID()}.${foto.type.split('/')[1]}`;
    const { error } = await this.storage().upload(path, foto, { contentType: foto.type });
    if (error) throw error;
    return { foto_url: this.storage().getPublicUrl(path).data.publicUrl, foto_path: path };
  }

  async eliminar(hito: HitoHistoria): Promise<void> {
    // el .select() devuelve lo borrado: si RLS lo bloquea no hay error, solo viene vacío
    const { data, error } = await this.supabaseService.supabase
      .from('historia')
      .delete()
      .eq('id', hito.id)
      .select('id');

    if (error) throw error;
    if (!data?.length) throw new Error('No se borró el hito (¿falta permiso en Supabase?).');

    // best-effort: el hito ya no se ve aunque falle el borrado de la foto
    if (hito.foto_path) {
      await this.supabaseService.supabase.storage.from(BUCKET).remove([hito.foto_path]);
    }
  }
}
