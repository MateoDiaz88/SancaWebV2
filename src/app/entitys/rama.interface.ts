export interface Rama {
    id: string;
    nombre: string;
    descripcion: string | null;
}

export interface Equipo {
    id: string;
    nombre: string;
    color: string;
    rama_id: string;
}

export type RolEquipo = 'integrante' | 'guia' | 'subguia';

export interface IntegranteRama {
    id: string;
    nombre: string;
    apellido: string;
    dni: string;
    rama_id: string;
    equipo_id: string | null;
    rol_equipo: RolEquipo | null;
}

export interface EquipoConIntegrantes extends Equipo {
    integrantes: IntegranteRama[];
}