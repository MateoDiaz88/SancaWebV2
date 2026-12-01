import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { HitoHistoria } from '../../entitys/hito-historia.interface';

const BUCKET = 'historia';
export const HISTORIA_FOTO_MAX_BYTES = 5 * 1024 * 1024;   // mismo límite que el bucket en historia.sql
export const HISTORIA_FOTO_TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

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

  async crear(hito: {
    titulo: string;
    descripcion: string;
    fecha: string;
    foto: File | null;
  }): Promise<void> {
    const storage = this.supabaseService.supabase.storage.from(BUCKET);

    let foto_url: string | null = null;
    let foto_path: string | null = null;

    // La foto es opcional: un hito puede ser solo texto.
    if (hito.foto) {
      if (!HISTORIA_FOTO_TIPOS.includes(hito.foto.type)) {
        throw new Error('La foto tiene que ser JPG, PNG o WEBP.');
      }
      if (hito.foto.size > HISTORIA_FOTO_MAX_BYTES) {
        throw new Error('La foto pesa más de 5 MB.');
      }

      const extension = hito.foto.type.split('/')[1];
      foto_path = `${crypto.randomUUID()}.${extension}`;

      const subida = await storage.upload(foto_path, hito.foto, { contentType: hito.foto.type });
      if (subida.error) throw subida.error;

      foto_url = storage.getPublicUrl(foto_path).data.publicUrl;
    }

    const { error } = await this.supabaseService.supabase
      .from('historia')
      .insert({
        titulo: hito.titulo,
        descripcion: hito.descripcion,
        fecha: hito.fecha,
        foto_url,
        foto_path,
      });

    if (error) {
      // si no se guardó el hito, la foto quedaría huérfana en el bucket
      if (foto_path) await storage.remove([foto_path]);
      throw error;
    }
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
