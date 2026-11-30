import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { Evento, EventoForm, FilaAsistencia, RespuestaAsistencia } from '../../entitys/evento.interface';
import { PushService } from '../push-service/push-service';

@Injectable({
  providedIn: 'root',
})
export class EventosService {
  private client = inject(SupabaseService).supabase;
  private pushService = inject(PushService);
  private columnas =
    'id, titulo, descripcion, tipo, lugar, rama, creado_por, fecha, fechaFin:fecha_fin, hora';

  private aFila = (d: EventoForm) => ({
    titulo: d.titulo, descripcion: d.descripcion, tipo: d.tipo, lugar: d.lugar,
    rama: d.rama, fecha: d.fecha, fecha_fin: d.fechaFin, hora: d.hora,
  });

  // eventos que se pisan con el rango [desde, hasta]
  async listar(desde: string, hasta: string): Promise<Evento[]> {
    const { data, error } = await this.client
      .from('eventos')
      .select(this.columnas)
      .lte('fecha', hasta)
      .gte('fecha_fin', desde)
      .order('fecha')
      .order('hora', { nullsFirst: true });

    if (error) throw error;

    const eventos = (data ?? []) as unknown as Evento[];

    return eventos.map(e => ({
      ...e,
      hora: e.hora ? e.hora.slice(0, 5) : null
    }));
  }

  /**
   * Próximos eventos del protagonista: los generales (rama null) y los de su rama.
   * El filtro vive acá para que el componente no tenga que conocer la regla.
   */
  async listarProximos(rama: string | null, limite = 5): Promise<Evento[]> {
    // Fecha local: con toISOString() en UTC-3 se adelantaba un día de noche.
    const ahora = new Date();
    const hoy = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
    const eventos = await this.listar(hoy, '9999-12-31');

    return eventos
      .filter(e => e.rama === null || e.rama === rama)
      .slice(0, limite);
  }

  async crear(d: EventoForm) {
    const { error } = await this.client.from('eventos').insert(this.aFila(d));
    if (error) throw error;

    // Solo eventos nuevos (no ediciones). El push es best-effort: no falla si no se envía.
    const fecha = `${d.fecha}${d.hora ? ` ${d.hora}` : ''}`;
    void this.pushService.enviar({
      titulo: 'Nuevo evento',
      cuerpo: `${d.titulo} — ${fecha}${d.lugar ? ` · ${d.lugar}` : ''}`,
      rama: d.rama,
    }).catch(() => {});
  }

  async actualizar(id: string, d: EventoForm) {
    const { error } = await this.client.from('eventos').update(this.aFila(d)).eq('id', id);
    if (error) throw error;
  }

  async eliminar(id: string) {
    const { error } = await this.client.from('eventos').delete().eq('id', id);
    if (error) throw error;
  }

  // --- Asistencia (funciones de supabase/sql/asistencias.sql) ---

  async responderAsistencia(eventoId: string, respuesta: RespuestaAsistencia) {
    const { error } = await this.client.rpc('responder_asistencia', { p_evento: eventoId, p_respuesta: respuesta });
    if (error) throw new Error(error.message);
  }

  // evento_id -> respuesta del usuario logueado
  async misAsistencias(): Promise<Map<string, RespuestaAsistencia>> {
    const { data, error } = await this.client.rpc('mis_asistencias');
    if (error) throw error;
    return new Map((data ?? []).map((f: { evento_id: string; respuesta: RespuestaAsistencia }) => [f.evento_id, f.respuesta]));
  }

  async asistenciaEvento(eventoId: string): Promise<FilaAsistencia[]> {
    const { data, error } = await this.client.rpc('asistencia_evento', { p_evento: eventoId });
    if (error) throw new Error(error.message);
    return data ?? [];
  }


  async obtenerProximoEvento(
    rama: string | null,
    rol: string | null
  ): Promise<Evento | null> {

    const hoy = new Date().toISOString().split('T')[0];

    let query = this.client
      .from('eventos')
      .select('*')
      .gte('fecha_fin', hoy);

    // Si no es administrador, filtra por su rama
    if (rol !== 'admin') {
      if (!rama) return null;

      query = query.or(`rama.eq.${rama},rama.is.null`);
    }

    const { data, error } = await query
      .order('fecha', { ascending: true })
      .order('hora', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    return data as Evento | null;
  }
}
