// supabase/functions/actualizar-mi-perfil/index.ts
// El usuario logueado cambia SUS datos: nombre, apellido, correo y/o contraseña.
// Va en el servidor porque el correo vive en dos lugares (Auth y perfiles) que tienen que coincidir:
// login-dni busca el mail en perfiles y con ese mail inicia sesión en Auth.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const responder = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  // Verify JWT = false en config.toml: la identidad se toma del token con auth.getUser().
  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });

  // 1. ¿Quién llama? Solo puede tocar su propio perfil (user.id sale del token, no del body)
  const { data: { user } } = await caller.auth.getUser();
  if (!user?.email) return responder({ error: 'No autenticado.' }, 401);

  const { data: yo } = await admin
    .from('perfiles')
    .select('rol, activo, nombre, apellido, email')
    .eq('id', user.id)
    .single();
  if (!yo?.activo) return responder({ error: 'Usuario inactivo.' }, 403);
  if (yo.rol !== 'protagonista') return responder({ error: 'Solo los protagonistas pueden editar su perfil.' }, 403);

  // 2. Validar
  const d = await req.json();
  const nombre = (d.nombre ?? '').trim();
  const apellido = (d.apellido ?? '').trim();
  const email = (d.email ?? '').trim().toLowerCase();
  const passwordNueva = d.passwordNueva ?? '';

  if (!nombre || !apellido) return responder({ error: 'Nombre y apellido son obligatorios.' }, 400);
  if (nombre.length > 60 || apellido.length > 60) return responder({ error: 'Nombre o apellido demasiado largos.' }, 400);
  if (!/^\S+@\S+\.\S+$/.test(email)) return responder({ error: 'Correo inválido.' }, 400);
  if (passwordNueva && passwordNueva.length < 6) {
    return responder({ error: 'La contraseña nueva debe tener al menos 6 caracteres.' }, 400);
  }

  const cambiaEmail = email !== user.email.toLowerCase();
  const cambiaPassword = passwordNueva !== '';

  // 3. Para cambiar correo o contraseña hay que confirmar la contraseña actual
  if (cambiaEmail || cambiaPassword) {
    const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!);
    const { error: errActual } = await anon.auth.signInWithPassword({
      email: user.email,
      password: d.passwordActual ?? '',
    });
    if (errActual) return responder({ error: 'La contraseña actual no es correcta.' }, 400);
  }

  // 4. Auth primero (correo y/o contraseña)
  if (cambiaEmail || cambiaPassword) {
    const { error: errAuth } = await admin.auth.admin.updateUserById(user.id, {
      ...(cambiaEmail ? { email, email_confirm: true } : {}),
      ...(cambiaPassword ? { password: passwordNueva } : {}),
    });
    if (errAuth) {
      const duplicado = errAuth.message.toLowerCase().includes('already');
      return responder({ error: duplicado ? 'Ya existe una cuenta con ese correo.' : 'No se pudo actualizar la cuenta.' }, 400);
    }
  }

  // 5. Después el perfil; si falla, el correo de Auth vuelve al anterior para que no queden distintos
  const { error: errPerfil } = await admin
    .from('perfiles')
    .update({ nombre, apellido, email })
    .eq('id', user.id);

  if (errPerfil) {
    if (cambiaEmail) {
      await admin.auth.admin.updateUserById(user.id, { email: user.email, email_confirm: true });
    }
    const duplicado = errPerfil.code === '23505';
    return responder({ error: duplicado ? 'Ya existe un usuario con ese correo.' : 'No se pudo guardar el perfil.' }, 400);
  }

  return responder({ nombre, apellido, email, cambioPassword: cambiaPassword });
});
