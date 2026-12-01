import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { MaterialNuevo, MaterialRama } from '../../entitys/material.interface';

const BUCKET = 'materiales-rama';

// mismos límites que el bucket y los check de supabase/sql/materiales_rama.sql
export const ARCHIVO_MAX_BYTES = 10 * 1024 * 1024;
export const ARCHIVO_TIPOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

const EXTENSIONES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXTENSION_POR_NOMBRE: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

@Injectable({
  providedIn: 'root',
})
export class MaterialesService {
  private client = inject(SupabaseService).supabase;

  /** RLS ya filtra por rol y rama; el filtro acá solo evita consultar de más. */
  async listar(rama: string | null, rol: string | null): Promise<MaterialRama[]> {
    if (rol !== 'admin' && !rama) return [];

    let query = this.client.from('materiales_rama').select('*');
    if (rol !== 'admin') query = query.eq('rama', rama);

    const { data, error } = await query.order('creado_en', { ascending: false });
    if (error) throw error;
    return (data ?? []) as MaterialRama[];
  }

  /** Acepta la extensión como fallback porque algunos navegadores no informan el MIME. */
  mimeDelArchivo(archivo: File): string | null {
    if (ARCHIVO_TIPOS.includes(archivo.type)) return archivo.type;

    const extension = archivo.name.split('.').pop()?.toLowerCase() ?? '';
    return EXTENSION_POR_NOMBRE[extension] ?? null;
  }

  async subir(material: MaterialNuevo): Promise<void> {
    const mime = this.mimeDelArchivo(material.archivo);
    if (!mime) throw new Error('El archivo tiene que ser PDF, JPG, PNG o WEBP.');
    if (material.archivo.size > ARCHIVO_MAX_BYTES) throw new Error('El archivo pesa más de 10 MB.');

    const { data: { user } } = await this.client.auth.getUser();
    if (!user) throw new Error('Tu sesión venció. Ingresá de nuevo para subir materiales.');

    const storage = this.client.storage.from(BUCKET);
    const path = `${material.rama}/${crypto.randomUUID()}.${EXTENSIONES[mime]}`;

    const subida = await storage.upload(path, material.archivo, { contentType: mime });
    if (subida.error) throw subida.error;

    const { error } = await this.client.from('materiales_rama').insert({
      rama: material.rama,
      titulo: material.titulo.trim(),
      descripcion: material.descripcion?.trim() || null,
      archivo_path: path,
      archivo_nombre: material.archivo.name.slice(0, 200),
      mime_type: mime,
      bytes: material.archivo.size,
      visible_protagonistas: material.visibleProtagonistas,
      creado_por: user.id,
    });

    if (error) {
      // si no se guardó la fila, el archivo quedaría huérfano en el bucket
      await storage.remove([path]);
      throw error;
    }
  }

  /** Descarga el blob (el bucket es privado) y lo guarda con el nombre original. */
  async descargar(material: MaterialRama): Promise<void> {
    const { data, error } = await this.client.storage.from(BUCKET).download(material.archivo_path);
    if (error) throw error;
    if (!data) throw new Error('No se pudo descargar el archivo.');

    const url = URL.createObjectURL(data);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = material.archivo_nombre.replace(/[\r\n]/g, '_');
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async eliminar(material: MaterialRama): Promise<void> {
    // .select() devuelve lo borrado: si RLS lo bloquea no hay error, solo viene vacío
    const { data, error } = await this.client
      .from('materiales_rama')
      .delete()
      .eq('id', material.id)
      .select('archivo_path');

    if (error) throw error;
    if (!data?.length) throw new Error('No se borró el material (¿falta permiso en Supabase?).');

    // best-effort: el material ya no se ve aunque falle el borrado del archivo
    await this.client.storage.from(BUCKET).remove([material.archivo_path]);
  }
}
