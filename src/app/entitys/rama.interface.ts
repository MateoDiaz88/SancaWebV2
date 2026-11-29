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

// Guía y subguía son únicos por equipo (validado en AsignarRol.rolDisponible).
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

// Lo que devuelve mi_equipo() (sin DNI ni correo) ya agrupado por el servicio.
export interface CompaneroEquipo {
    id: string;
    nombre: string;
    apellido: string;
    rol: RolEquipo;
}

export interface MiEquipoInfo {
    id: string;
    nombre: string;
    color: string;
    integrantes: CompaneroEquipo[];
}