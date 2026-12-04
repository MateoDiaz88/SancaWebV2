import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { Cuota, CuotasConfig } from '../../entitys/cuotas.interface';

@Injectable({
  providedIn: 'root',
})
export class CuotasService {
  private supabase = inject(SupabaseService);
  client = this.supabase.supabase;

  // Convierte el amount que Postgres devuelve como string a number.
  private normalizarCuota(c: any): Cuota {
    return {
      id: c.id,
      userId: c.userId ?? c.user_id,
      year: Number(c.year),
      month: Number(c.month),
      paid: !!c.paid,
      paidAt: c.paidAt ?? c.paid_at ?? null,
      amount: c.amount === null || c.amount === undefined ? null : Number(c.amount),
    };
  }

  async listar(year: number): Promise<Cuota[]> {
    const { data, error } = await this.client
      .from('cuotas')
      .select('id, userId:user_id, year, month, paid, paidAt:paid_at, amount')
      .eq('year', year);
    if (error) throw error;
    return (data ?? []).map((c) => this.normalizarCuota(c));
  }

  async listarConfig(): Promise<CuotasConfig[]> {
    const { data, error } = await this.client
      .from('cuotas_config')
      .select('id, year, amount, vigente_desde')
      .order('vigente_desde', { ascending: false });

    if (error) throw error;

    return (data ?? []).map((c) => ({
      ...c,
      amount: Number(c.amount),
    })) as CuotasConfig[];
  }

  /**
   * Las escrituras pasan por funciones security definer (ver supabase/sql/cuotas.sql).
   * El servidor valida el rol, calcula el importe vigente y la fecha de pago: el cliente
   * no puede inventar esos valores ni marcarse cuotas ajenas.
   */
  async marcarPaga(userId: string, year: number, month: number): Promise<Cuota> {
    const { data, error } = await this.client.rpc('marcar_cuota_paga', {
      p_user: userId,
      p_year: year,
      p_month: month,
    });
    if (error) throw error;
    return this.normalizarCuota(data);
  }

  async marcarImpaga(userId: string, year: number, month: number): Promise<Cuota> {
    const { data, error } = await this.client.rpc('marcar_cuota_impaga', {
      p_user: userId,
      p_year: year,
      p_month: month,
    });
    if (error) throw error;
    return this.normalizarCuota(data);
  }

  // Primera cuota impaga del año (ordenada por mes): es la que muestra el inicio.
  async obtenerUltimaCuota(idUsuario: string) {
    const añoActual = new Date().getFullYear();

    const { data, error } = await this.client
      .from('cuotas')
      .select('*')
      .eq('user_id', idUsuario)
      .eq('year', añoActual)
      .eq('paid', false)
      .order('month', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Error al obtener cuota:', error);
      throw error;
    }

    return data;
  }

  async obtenerCuotasById(idUser: string | null): Promise<Cuota[]> {
    if (!idUser) return [];

    const añoActual = new Date().getFullYear();
    const { data, error } = await this.client
      .from('cuotas')
      .select('id, userId:user_id, year, month, paid, paidAt:paid_at, amount')
      .eq('user_id', idUser)
      .eq('year', añoActual);

    if (error) throw error;

    return (data ?? []).map((c) => this.normalizarCuota(c));
  }

  async obtenerConfiguracionCuota() {
    const { data, error } = await this.client
      .from('cuotas_config')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  /**
   * El monto nuevo se registra como otra fila vigente desde hoy (ver SQL).
   * Las cuotas ya pagadas conservan el monto que tenían.
   */
  async agregarConfig(monto: number, year: number): Promise<CuotasConfig> {
    const { data, error } = await this.client.rpc('configurar_cuota', {
      p_year: year,
      p_amount: monto,
    });
    if (error) throw error;

    return {
      id: data.id,
      year: Number(data.year),
      amount: Number(data.amount),
      vigente_desde: data.vigente_desde,
    } as CuotasConfig;
  }
}
