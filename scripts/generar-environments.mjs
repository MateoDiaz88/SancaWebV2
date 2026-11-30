// En Vercel no versionamos src/environments/: se generan desde las variables del deploy.
// Son valores públicos; la clave privada VAPID y service_role quedan solo en Supabase.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const archivos = [
  resolve(raiz, 'src/environments/environment.ts'),
  resolve(raiz, 'src/environments/environment.development.ts'),
];

const valores = {
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseKey: process.env.SUPABASE_ANON_KEY,
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
};

const faltan = Object.entries(valores).filter(([, valor]) => !valor).map(([clave]) => clave);

if (faltan.length) {
  // En local los archivos ya existen: el build sigue andando sin variables.
  if (archivos.every(existsSync)) {
    console.log('Environments locales detectados; se mantienen.');
    process.exit(0);
  }

  console.error(`Faltan variables de Vercel: ${faltan.join(', ')}`);
  process.exit(1);
}

// Comillas simples, como el resto del proyecto.
const texto = (valor) => `'${String(valor).replace(/'/g, "\\'")}'`;

const contenido = `export const environment = {
    supabaseUrl: ${texto(valores.supabaseUrl)},
    supabaseKey: ${texto(valores.supabaseKey)},
    vapidPublicKey: ${texto(valores.vapidPublicKey)},
};
`;

for (const archivo of archivos) {
  mkdirSync(dirname(archivo), { recursive: true });
  writeFileSync(archivo, contenido, 'utf8');
}

console.log('Environments generados desde las variables de Vercel.');
