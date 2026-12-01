import { NombreRama } from './usuario.interface';

export interface MaterialRama {
  id: string;
  rama: NombreRama;
  titulo: string;
  descripcion: string | null;
  archivo_path: string;
  archivo_nombre: string;
  mime_type: string;
  bytes: number;
  visible_protagonistas: boolean;
  creado_por: string;
  creado_en: string;
}

export interface MaterialNuevo {
  rama: NombreRama;
  titulo: string;
  descripcion: string | null;
  archivo: File;
  visibleProtagonistas: boolean;
}
