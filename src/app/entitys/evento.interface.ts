// entitys/evento.interface.ts
import { NombreRama } from './usuario.interface';

export type TipoEvento = 'reunion' | 'salida' | 'campamento' | 'otro';

export interface Evento {
    id: string;
    titulo: string;
    descripcion: string | null;
    tipo: TipoEvento;
    lugar: string | null;
    rama: NombreRama | null;      // null = todas las ramas
    fecha: string;          // 'YYYY-MM-DD'
    creado_por: string;
    fechaFin: string;       // 'YYYY-MM-DD'
    hora: string | null;    // 'HH:mm'
}

export type RespuestaAsistencia = 'voy' | 'no_voy';

// una fila de la lista de asistencia (respuesta null = todavía no respondió)
export interface FilaAsistencia {
    perfil_id: string;
    nombre: string;
    apellido: string;
    rama: NombreRama;
    respuesta: RespuestaAsistencia | null;
}

export interface EventoForm {
    titulo: string;
    tipo: TipoEvento;
    fecha: string;
    fechaFin: string;
    hora: string | null;
    lugar: string | null;
    rama: NombreRama | null;
    descripcion: string | null;
}