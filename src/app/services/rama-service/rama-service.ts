import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import {
  Rama,
  Equipo,
  IntegranteRama,
  EquipoConIntegrantes,
  RolEquipo,
  MiEquipoInfo
} from '../../entitys/rama.interface';

@Injectable({
  providedIn: 'root',
})
export class RamaService {

  private supabase = inject(SupabaseService);
  private client = this.supabase.supabase;

  // Obtener todas las ramas
  async listarRamas(): Promise<Rama[]> {
    const { data, error } = await this.client
      .from('ramas')
      .select('*')
      .order('nombre');

    if (error) throw error;

    return data as Rama[];
  }

  // Obtener una rama por su ID
  async obtenerRama(id: number): Promise<Rama | null> {
    const { data, error } = await this.client
      .from('ramas')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;

    return data as Rama | null;
  }

  // Obtener equipos de una rama
  async listarEquipos(ramaId: string): Promise<Equipo[]> {
    const { data, error } = await this.client
      .from('equipos')
      .select('*')
      .eq('rama_id', ramaId)
      .order('nombre');

    if (error) throw error;

    return data as Equipo[];
  }

  // Obtener integrantes de una rama
  async listarIntegrantes(ramaId: string): Promise<IntegranteRama[]> {
    const { data, error } = await this.client
      .from('perfiles')
      .select(`
        id,
        nombre,
        apellido,
        dni,
        rama_id,
        equipo_id,
        rol_equipo
      `)
      .eq('rama_id', ramaId)
      .order('apellido');

    if (error) throw error;

    return data as IntegranteRama[];
  }

  // Obtener equipos junto con sus integrantes
  async listarEquiposConIntegrantes(
    ramaId: string
  ): Promise<EquipoConIntegrantes[]> {

    const [equipos, integrantes] = await Promise.all([
      this.listarEquipos(ramaId),
      this.listarIntegrantes(ramaId)
    ]);

    return equipos.map(equipo => ({
      ...equipo,
      integrantes: integrantes.filter(
        integrante => integrante.equipo_id === equipo.id
      )
    }));
  }

  /**
   * Equipo del usuario logueado, desde la función mi_equipo() (solo lectura).
   * La función devuelve una fila por compañero; acá se agrupan en un solo objeto.
   */
  async miEquipo(): Promise<MiEquipoInfo | null> {
    const { data, error } = await this.client.rpc('mi_equipo');
    if (error) throw error;

    const filas = (data ?? []) as {
      equipo_id: string;
      equipo_nombre: string;
      equipo_color: string;
      perfil_id: string | null;
      nombre: string | null;
      apellido: string | null;
      rol_equipo: RolEquipo | null;
    }[];

    if (!filas.length) return null;

    const equipo = filas[0];
    return {
      id: equipo.equipo_id,
      nombre: equipo.equipo_nombre,
      color: equipo.equipo_color,
      integrantes: filas
        .filter(f => f.perfil_id !== null)
        .map(f => ({
          id: f.perfil_id!,
          nombre: f.nombre ?? '',
          apellido: f.apellido ?? '',
          rol: f.rol_equipo ?? 'integrante',
        })),
    };
  }

  // Crear equipo
  async crearEquipo(nombre: string, ramaId: string, color: string): Promise<Equipo> {
    const { data, error } = await this.client
      .from('equipos')
      .insert({
        nombre: nombre.trim(),
        rama_id: ramaId,
        color
      })
      .select()
      .single();

    if (error) throw error;

    return data as Equipo;
  }

  // Asignar integrante a un equipo
  async asignarIntegrante(
    integranteId: string,
    equipoId: string,
    rol: RolEquipo = 'integrante'
  ): Promise<void> {

    const { error } = await this.client
      .from('perfiles')
      .update({
        equipo_id: equipoId,
        rol_equipo: rol
      })
      .eq('id', integranteId);

    if (error) throw error;
  }

  // Cambiar rol dentro del equipo
  async cambiarRol(
    integranteId: string,
    rol: RolEquipo
  ): Promise<void> {

    const { error } = await this.client
      .from('perfiles')
      .update({ rol_equipo: rol })
      .eq('id', integranteId);

    if (error) throw error;
  }

  // Quitar integrante de su equipo
  async quitarDeEquipo(integranteId: string): Promise<void> {
    const { error } = await this.client
      .from('perfiles')
      .update({
        equipo_id: null,
        rol_equipo: null
      })
      .eq('id', integranteId);

    if (error) throw error;
  }

  // Eliminar equipo
  async eliminarEquipo(equipoId: number): Promise<void> {
    const { error } = await this.client
      .from('equipos')
      .delete()
      .eq('id', equipoId);

    if (error) throw error;
  }

  async obtenerRamaPorNombre(nombre: string): Promise<Rama | null> {
    const { data, error } = await this.client
      .from('ramas')
      .select('*')
      .ilike('nombre', nombre.trim())
      .maybeSingle();

    if (error) throw error;

    return data as Rama | null;
  }

  async actualizarEquipo(
    equipoId: string,
    nombre: string,
    color: string
  ): Promise<Equipo> {
    const { data, error } = await this.client
      .from('equipos')
      .update({
        nombre,
        color
      })
      .eq('id', equipoId)
      .select()
      .single();

    if (error) throw error;

    return data;
  }
}