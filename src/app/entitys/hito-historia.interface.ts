export interface HitoHistoria {
  id: string;
  titulo: string;
  descripcion: string;
  fecha: string;              // 'YYYY-MM-DD'
  foto_url: string | null;    // la foto es opcional
  foto_path: string | null;
  creado_en: string;
}
