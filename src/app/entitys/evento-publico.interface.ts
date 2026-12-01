export interface EventoPublico {
  id: string;
  titulo: string;
  descripcion: string;
  fecha: string;        // 'YYYY-MM-DD'
  foto_url: string;
  foto_path: string | null;
  creado_en: string;
}
