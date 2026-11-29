
export type NombreRama = 'manada' | 'unidad' | 'caminantes' | 'rover';

// lo que manda el formulario "Mi perfil"; las contraseñas van vacías si no se cambian
export interface MiPerfilForm {
    nombre: string;
    apellido: string;
    email: string;
    passwordNueva: string;
    passwordActual: string;
}

// lo que devuelve la función cumples_de_mi_rama (sin año, a propósito)
export interface Cumple {
    id: string;
    nombre: string;
    apellido: string;
    mes: number;   // 1-12
    dia: number;
}
export interface Usuario {
    id: string;
    dni: string;
    nombre: string;
    apellido: string;
    email: string;
    fechaNacimiento: string;   // 'YYYY-MM-DD'
    rol: 'protagonista' | 'educador' | 'admin';
    rama: NombreRama | null;
    ramaId: string | null;
    fechaIngreso: string;
    activo: boolean;
}

