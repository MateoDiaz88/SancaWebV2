import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  // Un solo cliente para toda la app. La clave es la anon/publishable: es pública a propósito.
  private client: SupabaseClient = createClient(
    environment.supabaseUrl,
    environment.supabaseKey,
  );

  get supabase() {
    return this.client;
  }
}
