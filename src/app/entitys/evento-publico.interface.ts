export interface EventoPublico {
  id: string;
  titulo: string;
  descripcion: string;
  fecha: string;              // día de inicio, 'YYYY-MM-DD'
  hora_inicio: string | null; // 'HH:MM:SS'; null en los eventos cargados antes del horario
  fecha_fin: string;          // 'YYYY-MM-DD'
  hora_fin: string | null;
  termina_en: string;         // fecha y hora exactas de fin: desde ahí deja de verse en la portada
  foto_url: string;
  foto_path: string | null;
  foto_pos_x: number;         // 0 a 100: qué parte de la foto se ve en el cuadrado (50 = centro)
  foto_pos_y: number;
  foto_zoom: number;          // 100 a 300 (%): 100 = la foto justo llena el cuadrado
  creado_en: string;
}
