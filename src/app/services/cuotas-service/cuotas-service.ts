import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase-service/supabase-service';
import { Cuotas } from '../../components/cuotas/cuotas';
import { Cuota, CuotasConfig } from '../../entitys/cuotas.interface';

@Injectable({
  providedIn: 'root',
})
export class CuotasService {
  private supabase = inject(SupabaseService);
  client = this.supabase.supabase;

  async listar(year: number): Promise<Cuota[]> {
    // Postgres devuelve los numeric como string: los convertimos para poder compararlos.
    const { data, error } = await this.client
      .from('cuotas')
      .select('id, userId:user_id, year, month, paid, paidAt:paid_at, amount')
      .eq('year', year);
    if (error) throw error;
    return (data ?? []).map(c => ({ ...c, amount: c.amount === null ? null : Number(c.amount) })) as Cuota[];
  }



  async listarConfig(): Promise<CuotasConfig[]> {
    const { data, error } = await this.client
      .from('cuotas_config')
      .select('id, year, amount, vigente_desde')
      .order('vigente_desde', { ascending: false });

    if (error) throw error;

    return (data ?? []).map(c => ({
      ...c,
      amount: Number(c.amount)
    })) as CuotasConfig[];
  }

  async pagarCuota(idCuota: string) {
    const { error } = await this.client
      .from("cuotas")
      .update({ "paid": true })
      .eq("id", idCuota);

    if (error) {
      throw error;
    }
  }

  /**
   * upsert por (user_id, year, month): crea la fila si no existe y la pisa si ya estaba.
   * paid_at se guarda solo con fecha (date), sin hora.
   */
  async marcarPaga(userId: string, year: number, month: number, amount: number) {
    const { error } = await this.client.from('cuotas').upsert(
      {
        user_id: userId, year, month, paid: true,
        paid_at: new Date().toISOString().split('T')[0], amount,
      },
      { onConflict: 'user_id,year,month' },
    );
    if (error) throw error;
  }

  // Al desmarcar también se limpia el monto: sino quedaría el de una cuota pagada antes.
  async marcarImpaga(userId: string, year: number, month: number) {
    const { error } = await this.client
      .from('cuotas')
      .update({ paid: false, paid_at: null, amount: null })
      .eq('user_id', userId).eq('year', year).eq('month', month);
    if (error) throw error;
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

  async obtenerCuotasById(idUser: string | null) {
    const hoy = new Date();
    const añoActual = hoy.getFullYear()
    const { data, error } = await this.client.from("cuotas")
      .select("*")
      .eq("user_id", idUser)
      .eq("year", añoActual);

    if (error) {
      throw error;
    }

    return data;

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
   * El monto nuevo se agrega como otra fila: vigente_desde indica desde cuándo rige.
   * Las cuotas ya pagadas conservan el monto que tenían.
   */
  async agregarConfig(monto: number, year: number) {
    const { data, error } = await this.client
      .from('cuotas_config')
      .insert({
        year,
        amount: monto,
        vigente_desde: new Date().toISOString().split('T')[0]
      })
      .select('id, year, amount, vigente_desde')
      .single();

    if (error) throw error;

    return {
      ...data,
      amount: Number(data.amount)
    } as CuotasConfig;
  }
}

