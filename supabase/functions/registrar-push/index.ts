// supabase/functions/registrar-push/index.ts
// Alta y baja de suscripciones push. Verify JWT = false: la identidad se valida acá.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const responder = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

async function registrar(req: Request): Promise<Response> {
  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });

  const { data: { user } } = await caller.auth.getUser();
  if (!user) return responder({ error: 'No autenticado.' }, 401);

  const d = await req.json().catch(() => ({}));

  // Baja: el front manda el endpoint que quiere quitar.
  if (d.baja === true) {
    const endpoint = d.endpoint;
    if (typeof endpoint !== 'string' || !endpoint) {
      return responder({ error: 'Endpoint inválido.' }, 400);
    }

    const { error } = await admin
      .from('push_subscriptions')
      .delete()
      .eq('user_id', user.id)
      .eq('endpoint', endpoint);

    if (error) return responder({ error: 'No se pudo quitar la suscripción.' }, 500);
    return responder({ ok: true });
  }

  // Alta (o actualización del mismo dispositivo).
  const suscripcion = d.suscripcion;
  const endpoint = suscripcion?.endpoint;
  const keys = suscripcion?.keys;

  if (typeof endpoint !== 'string' || !endpoint || !keys?.p256dh || !keys?.auth) {
    return responder({ error: 'Suscripción inválida.' }, 400);
  }

  const { error } = await admin.from('push_subscriptions').upsert({
    user_id: user.id,
    endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    actualizado_en: new Date().toISOString(),
  });

  if (error) return responder({ error: 'No se pudo guardar la suscripción.' }, 500);
  return responder({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    return await registrar(req);
  } catch (error) {
    console.error('Error en registrar-push:', error);
    return responder({ error: 'No se pudo registrar la suscripción.' }, 500);
  }
});
