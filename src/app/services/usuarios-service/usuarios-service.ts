import { inject, Injectable } from '@angular/core';
import { UsuarioFormValue } from '../../components/usuario-form/usuario-form';
import { SupabaseService } from '../supabase-service/supabase-service';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { Cumple, MiPerfilForm, Usuario } from '../../entitys/usuario.interface';
import { Evento } from '../../entitys/evento.interface';

@Injectable({
  providedIn: 'root',
})
export class UsuariosService {
  private supabaseService = inject(SupabaseService);

  supabase = this.supabaseService.supabase;


  async crear(datos: UsuarioFormValue): Promise<Usuario> {
    const { data, error } = await this.supabase.functions.invoke<Usuario>('crear-usuario', {
      body: datos,
    });

    if (error) {
      let mensaje = 'No se pudo crear el usuario.';
      if (error instanceof FunctionsHttpError) {
        const cuerpo = await error.context.json();
        mensaje = cuerpo.error ?? mensaje;
      }
      throw new Error(mensaje);
    }

    return data!;
  }

  // el protagonista edita sus propios datos (Edge Function actualizar-mi-perfil)
  async actualizarMiPerfil(datos: MiPerfilForm): Promise<{ nombre: string; apellido: string; email: string }> {
    const { data, error } = await this.supabase.functions.invoke('actualizar-mi-perfil', {
      body: datos,
    });

    if (error) {
      let mensaje = 'No se pudieron guardar los cambios.';
      if (error instanceof FunctionsHttpError) {
        const cuerpo = await error.context.json();
        mensaje = cuerpo.error ?? mensaje;
      }
      throw new Error(mensaje);
    }

    return data;
  }

  async cargarUsuarios(): Promise<Usuario[]> {
    // la base usa snake_case y la interfaz Usuario camelCase: los alias "nuevo:columna" los traducen
    const { data, error } = await this.supabase.from("perfiles").select(
      'id, dni, nombre, apellido, email, rol, rama, activo, fechaNacimiento:fecha_nacimiento, fechaIngreso:fecha_ingreso, ramaId:rama_id'
    );

    if (error) {
      throw error;
    }

    return data;

  }

  // función de Postgres (supabase/sql/cumples_de_mi_rama.sql): devuelve solo nombre y día/mes de la rama propia
  async cumplesDeMiRama(): Promise<Cumple[]> {
    const { data, error } = await this.supabase.rpc('cumples_de_mi_rama');

    if (error) {
      throw error;
    }

    return data ?? [];
  }

  async desactivarUsuario(id: string) {
    await this.cambiarActivo(id, false);
  }

  async reactivarUsuario(id: string) {
    await this.cambiarActivo(id, true);
  }

  private async cambiarActivo(id: string, activo: boolean) {
    const { error } = await this.supabase.from("perfiles")
      .update({ activo })
      .eq("id", id);

    if (error) {
      throw error;
    }
  }



  
}

