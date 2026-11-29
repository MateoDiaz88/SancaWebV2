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