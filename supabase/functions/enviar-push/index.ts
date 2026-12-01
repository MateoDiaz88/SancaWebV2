// supabase/functions/enviar-push/index.ts
// Envía avisos/eventos nuevos. Verify JWT = false: acá se valida que quien llama sea admin.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';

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

const RAMAS = ['manada', 'unidad', 'caminantes', 'rover'];

async function enviar(req: Request): Promise<Response> {
  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });

  const { data: { user } } = await caller.auth.getUser();
  if (!user) return responder({ error: 'No autenticado.' }, 401);

  const { data: yo } = await admin.from('perfiles').select('rol').eq('id', user.id).single();
  if (yo?.rol !== 'admin') return responder({ error: 'No tenés permisos para enviar notificaciones.' }, 403);

  const d = await req.json().catch(() => ({}));
  const titulo = String(d.titulo ?? '').trim();
  const cuerpo = String(d.cuerpo ?? '').trim();

  if (!titulo) return responder({ error: 'El título es obligatorio.' }, 400);

  // Si falta algún secreto, responder con CORS en vez de dejar que el runtime tire un 500 mudo.
  const subject = Deno.env.get('VAPID_SUBJECT');
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');

  if (!subject || !publicKey || !privateKey) {
    return responder({ error: 'Faltan secretos VAPID en Supabase (subject, pública o privada).' }, 500);
  }

  // rama null = aviso general: va a todos; si no, solo a esa rama.
  const rama = RAMAS.includes(d.rama) ? d.rama : null;

  webpush.setVapidDetails(subject, publicKey, privateKey);

  // Se leen los perfiles activos y después se filtran las suscripciones por ids.
  const { data: perfiles, error: errorPerfiles } = await admin
    .from('perfiles')
    .select('id, rama')
    .eq('activo', true);

  if (errorPerfiles) return responder({ error: 'No se pudieron leer los perfiles.' }, 500);

  const ids = new Set(
    (perfiles ?? [])
      .filter((p) => !rama || p.rama === rama)
      .map((p) => p.id),
  );

  const { data: suscripciones, error: errorSubs } = await admin
    .from('push_subscriptions')
    .select('user_id, endpoint, keys');

  if (errorSubs) return responder({ error: 'No se pudieron leer las suscripciones.' }, 500);

  const destinatarios = (suscripciones ?? []).filter((s) => ids.has(s.user_id));
  const payload = JSON.stringify({ title: titulo, body: cuerpo, url: typeof d.url === 'string' ? d.url : '/' });

  const resultados = await Promise.allSettled(
    destinatarios.map((s) => webpush.sendNotification(
      { endpoint: s.endpoint, keys: s.keys },
      payload,
    )),
  );

  // Una suscripción vencida se descarta para no seguir enviando a un dispositivo que ya no la tiene.
  const muertas = resultados.flatMap((r, i) =>
    r.status === 'rejected' && [404, 410].includes(r.reason?.statusCode)
      ? [destinatarios[i].endpoint]
      : [],
  );

  if (muertas.length) {
    await admin.from('push_subscriptions').delete().in('endpoint', muertas);
  }

  const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
  return responder({ enviados, fallidos: resultados.length - enviados });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    return await enviar(req);
  } catch (error) {
    // Cualquier excepción también devuelve CORS: así el front ve el error real, no un fallo de red.
    console.error('Error en enviar-push:', error);
    return responder({ error: 'No se pudo enviar el push. Revisá los secretos VAPID y los logs.' }, 500);
  }
});
