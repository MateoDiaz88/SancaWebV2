export interface HitoHistoria {
  id: string;
  titulo: string;
  descripcion: string;
  fecha: string;              // 'YYYY-MM-DD'
  foto_url: string | null;    // la foto es opcional
  foto_path: string | null;
  foto_pos_x: number;         // 0 a 100: qué parte de la foto se ve en el cuadrado (50 = centro)
  foto_pos_y: number;
  foto_zoom: number;          // 100 a 300 (%): 100 = la foto justo llena el cuadrado
  creado_en: string;
}
