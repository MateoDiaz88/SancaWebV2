# SancaWeb

Sitio web del Grupo Scout San Cayetano. Tiene una portada pública con la información del grupo, una línea de tiempo con su historia y un panel privado según el rol: los **protagonistas** ven sus cuotas, el calendario con los cumpleaños de su rama y confirman si van a cada evento; los **educadores** arman los equipos de su rama y ven quién confirmó asistencia; el **admin** da de alta usuarios, cobra cuotas, carga eventos, publica avisos y agrega hitos a la historia.

Hecho con Angular 21 y Supabase (base de datos PostgreSQL, autenticación y Edge Functions).

Publicado en Vercel: https://sanca-web-v2.vercel.app

## Modelo ambiental

### Propósito del sistema

Centralizar la organización del grupo scout: que cada familia sepa qué cuotas debe y cuándo es la próxima actividad, que los educadores tengan a mano a los integrantes de su rama y la asistencia a cada evento, y que el admin gestione usuarios, cuotas, calendario y avisos desde un solo lugar.

### Actores externos

| Actor | Qué le da o qué recibe del sistema |
|---|---|
| Visitante | Ve la portada (quiénes somos, ramas, contacto), la línea de tiempo de la historia e inicia sesión. |
| Protagonista | Ve su inicio, sus cuotas, el calendario de su rama con los cumpleaños, confirma asistencia, recibe notificaciones y edita su perfil. |
| Educador | Ve el calendario y la lista de asistencia de su rama, y arma los equipos de su rama (guía, subguía, integrantes). |
| Admin | Registra y desactiva usuarios, cobra cuotas y fija el monto, carga eventos y publica avisos. |
| Supabase Auth | Guarda las cuentas (correo y contraseña) y entrega la sesión (tokens JWT). |
| Supabase Database (PostgreSQL) | Guarda perfiles, ramas, equipos, cuotas, eventos, avisos y asistencias, con permisos por fila (RLS). |
| Supabase Edge Functions | Hacen en el servidor lo que necesita la clave de servicio: login por DNI, crear usuarios y actualizar el perfil propio. |
| Vercel | Sirve la aplicación compilada. |

### Lista de eventos

| N.º | Evento | Actor | Respuesta del sistema |
|---|---|---|---|
| 1 | Un usuario inicia sesión con DNI y contraseña | Protagonista, educador, admin | `login-dni` busca el correo por DNI (solo activos), inicia sesión en Auth y devuelve la sesión; Angular carga el perfil y lo manda a `/admin` o `/app` según el rol. |
| 2 | El admin registra un usuario | Admin | El formulario sugiere la rama según la edad. `crear-usuario` valida los datos, crea la cuenta en Auth y el perfil; si el perfil falla, borra la cuenta para no dejarla a medias. |
| 3 | El admin desactiva un usuario | Admin | Marca el perfil como inactivo (baja lógica): ya no puede entrar y sale de las listas. |
| 4 | El admin fija el monto de la cuota | Admin | Guarda un nuevo registro en `cuotas_config` con la fecha desde la que rige. |
| 5 | El admin marca una cuota como paga o impaga | Admin | Cambia la tabla al instante y guarda en la base; si falla, vuelve atrás. |
| 6 | El protagonista revisa sus cuotas | Protagonista | Muestra los meses del año (marzo a diciembre) como pagada, pendiente o vencida, primero lo que debe. |
| 7 | El admin crea, edita o borra un evento | Admin | Guarda el evento (reunión, salida, campamento u otro) para una rama o para todo el grupo. |
| 8 | El protagonista confirma si va a un evento | Protagonista | `responder_asistencia` valida que el evento sea de su rama y no haya terminado, y guarda "voy" o "no voy" (si ya había respondido, lo pisa). |
| 9 | El educador o el admin ven la asistencia | Educador, admin | `asistencia_evento` devuelve todos los protagonistas que corresponden, hayan respondido o no. |
| 10 | El admin publica o borra un aviso | Admin | Guarda el aviso para todo el grupo o para una rama, marcado como importante o no. |
| 11 | El protagonista abre la campanita | Protagonista | Junta avisos, próximos eventos, cumpleaños de la rama y cuotas, y marca como nuevas las posteriores a la última vez que la abrió. |
| 12 | El protagonista edita su perfil | Protagonista | `actualizar-mi-perfil` cambia nombre, apellido, correo o contraseña; para cambiar correo o contraseña pide la contraseña actual. |
| 13 | El educador arma los equipos de su rama | Educador | Crea, edita o borra equipos y asigna integrantes con su rol (guía, subguía, integrante). |
| 14 | El admin agrega un hito a la historia | Admin | Guarda el hito (con foto opcional) y aparece en la línea de tiempo pública `/historia`, ordenado por fecha. |

### Entorno de desarrollo

Node.js con npm 11, Angular CLI 21, TypeScript 5.9, Visual Studio Code, Git y GitHub, Windows 11. El backend es Supabase (no hay servidor propio): el proyecto se administra desde el panel web de Supabase. En producción corre en Vercel.

## Estructura del proyecto

```
SancaWebV2/
├── angular.json, package.json, tsconfig*.json
├── public/                     ← legacy: el favicon viejo quedó acá pero no se publica (assets solo copia src/assets)
├── src/
│   ├── index.html, main.ts, styles.css
│   ├── environments/           ← URL y clave pública (anon) de Supabase
│   ├── assets/img/             ← logos, fotos, escudos de las ramas y favicon.png/.ico (logo circular del nav)
│   └── app/
│       ├── app.routes.ts       ← rutas: "", historia, login, admin (adminGuard), app (authGuard)
│       ├── app.config.ts       ← router y carga de la sesión antes de arrancar (provideAppInitializer)
│       ├── pages/              ← una carpeta por pantalla
│       │   ├── home/           ← portada pública
│       │   ├── historia/       ← línea de tiempo pública con la historia del grupo
│       │   ├── login/          ← ingreso con DNI y contraseña
│       │   ├── admin/          ← panel del admin: usuarios, alta, cuotas, calendario, avisos, eventos e historia
│       │   └── usuario/        ← panel de protagonistas y educadores
│       ├── components/         ← partes que usan las páginas
│       │   ├── nav-bar/        ← barra superior (cambia según haya sesión y rol)
│       │   ├── eventos-publicos-admin/ ← alta y borrado de los eventos de la portada
│       │   ├── historia-admin/ ← alta y borrado de los hitos de la línea de tiempo
│       │   ├── usuario-form/   ← alta y edición de usuarios
│       │   ├── cuotas/         ← tabla de cuotas del admin (todos los protagonistas)
│       │   ├── mis-cuotas/     ← cuotas del protagonista logueado
│       │   ├── calendario/     ← calendario mensual, eventos, cumpleaños y asistencia
│       │   ├── avisos/         ← lista y alta de avisos
│       │   ├── notificaciones/ ← campanita con avisos, eventos, cumples y cuotas
│       │   ├── mi-perfil/      ← el protagonista edita sus datos
│       │   ├── mi-rama/        ← equipos de la rama (educador)
│       │   ├── mi-equipo/      ← equipo del protagonista (solo lectura)
│       │   ├── mis-eventos/    ← próximos eventos y respuesta rápida de asistencia
│       │   ├── guia-rapida/    ← preguntas frecuentes del panel
│       │   └── equipo-form/, crear-equipo-form/, asignar-rol/  ← modales de mi-rama
│       ├── services/           ← todo lo que habla con Supabase; los componentes llaman a estos
│       │   ├── supabase-service/   ← crea el cliente de Supabase una sola vez
│       │   ├── auth-service/       ← login, logout y datos del usuario logueado (signals)
│       │   ├── usuarios-service/   ← usuarios, mi perfil y cumpleaños de la rama
│       │   ├── cuotas-service/     ← cuotas y monto
│       │   ├── eventos-service/    ← eventos, próximos eventos y asistencia
│       │   ├── avisos-services/    ← avisos
│       │   ├── eventos-publicos-service/ ← eventos de la portada y sus fotos
│       │   ├── historia-service/   ← hitos de la línea de tiempo y sus fotos
│       │   ├── rama-service/       ← ramas, equipos y mi equipo (solo lectura)
│       │   ├── loading-service/    ← pantalla de carga
│       │   └── notificacion-service/ ← modal de éxito, error, advertencia o información
│       ├── guard/              ← authGuard (hay sesión) y adminGuard (rol admin)
│       ├── entitys/            ← interfaces de TypeScript (Usuario, Evento, Cuota, Aviso, Rama...)
│       └── shared/             ← spinner, modal de notificación y utilidades de fechas
└── supabase/
    ├── config.toml
    ├── functions/              ← Edge Functions (Deno)
    │   ├── login-dni/
    │   ├── crear-usuario/
    │   └── actualizar-mi-perfil/
    └── sql/                    ← funciones de Postgres que hay que correr en el SQL Editor
        ├── asistencias.sql
        ├── cumples_de_mi_rama.sql
        ├── eventos_publicos.sql
        ├── eventos_publicos_v2.sql ← horario, fin, encuadre de la foto y permiso de edición
        ├── historia.sql
        ├── historia_v2.sql      ← encuadre de la foto y permiso de edición
        └── mi_equipo.sql        ← equipo del protagonista, sin datos sensibles
```

Los componentes no llaman a Supabase directamente: todo pasa por los servicios de `services/`, así la lógica de datos está en un solo lugar. Las páginas se cargan bajo demanda (`loadComponent`), así la portada no descarga el código del panel de admin.

## Librerías

| Librería | Para qué la usamos |
|---|---|
| Angular 21 (core, router, forms) | Componentes standalone, rutas con guards, formularios reactivos y signals para el estado. |
| @supabase/supabase-js | Cliente de Supabase: consultas a las tablas, llamadas a funciones (`rpc`), Edge Functions y sesión. |
| @lucide/angular | Íconos. |
| RxJS | Lo usa Angular por dentro. |
| Vitest + jsdom | Tests unitarios (`ng test`). |
| Prettier | Formato del código. |

## Cómo ejecutarlo

```
npm install
npx ng serve
```

Abrir http://localhost:4200. Para compilar la versión de producción: `npx ng build` (queda en `dist/sanca-web`).

### Archivos de entorno

Antes de compilar tienen que existir `src/environments/environment.ts` y `src/environments/environment.development.ts` con la misma forma:

```ts
export const environment = {
    supabaseUrl: 'https://...supabase.co',
    supabaseKey: 'sb_publishable_...',
    vapidPublicKey: '...',   // clave pública VAPID del push web
};
```

`angular.json` reemplaza `environment.ts` por `environment.development.ts` en el build de desarrollo: si falta ese archivo, `npm start` falla. Están excluidos del repo (`.gitignore`): hay que crearlos al clonar, o dejar que los genere `npm run build` a partir de las variables de Vercel. La clave de servicio (`service_role`) nunca va al frontend.

La URL y la clave pública (anon) de Supabase están en `src/environments/`. La clave anon es pública a propósito: lo que protege los datos son las políticas RLS y las funciones del servidor, no esa clave. La clave de servicio (`service_role`) solo existe dentro de las Edge Functions, como variable de entorno de Supabase, y nunca se sube al repo.

### Supabase

Las tablas (`perfiles`, `ramas`, `equipos`, `cuotas`, `cuotas_config`, `eventos`, `avisos`) y sus políticas RLS se crearon desde el panel de Supabase. Además hay que:

1. Correr en **SQL Editor > New query** el contenido de `supabase/sql/asistencias.sql`, `supabase/sql/cumples_de_mi_rama.sql`, `supabase/sql/mi_equipo.sql`, `supabase/sql/push_subscriptions.sql`, `supabase/sql/eventos_publicos.sql`, `supabase/sql/eventos_publicos_v2.sql`, `supabase/sql/historia.sql`, `supabase/sql/historia_v2.sql` y `supabase/sql/cuotas.sql` (una vez cada uno, los v2 después de su original).
2. Subir las Edge Functions de `supabase/functions/` (`login-dni`, `crear-usuario`, `actualizar-mi-perfil`, `registrar-push`, `enviar-push`) con **Verify JWT** desactivado, como figura en `supabase/config.toml`. `login-dni` se llama antes de tener sesión; las demás validan el token ellas mismas con `auth.getUser()`.

Si una función o un SQL no está creado, la página devuelve un 404 o un error de "function not found": no es un problema del código sino que falta crearlo en Supabase.

### Vercel

- Framework: Angular. Build Command: `npm run build`. El resultado queda en `dist/sanca-web/browser`.
- Antes de compilar, `npm run build` ejecuta `scripts/generar-environments.mjs`, que crea los dos archivos de `src/environments/` desde las variables de Vercel.
- Variables a cargar en Vercel (son públicas): `SUPABASE_URL`, `SUPABASE_ANON_KEY` (la publishable/anon) y `VAPID_PUBLIC_KEY`.
- La clave privada VAPID **no** va a Vercel: es un secreto de Supabase. Tampoco va la clave `service_role`.

## Seguridad

- **Login por DNI**: Supabase Auth solo sabe de correos. La función `login-dni` traduce DNI a correo en el servidor (con la clave de servicio), así el navegador nunca puede listar los correos de los demás. Ante cualquier error responde siempre "Credenciales incorrectas", para no revelar qué DNI existen.
- **Crear usuarios**: lo hace `crear-usuario` en el servidor, que primero comprueba con el token que quien llama sea admin. Si falla al guardar el perfil, borra la cuenta recién creada.
- **Mi perfil**: el id del usuario sale del token, no de lo que manda el navegador, así nadie puede editar el perfil de otro. El correo vive en dos lugares (Auth y `perfiles`); si el segundo guardado falla, el primero se revierte para que no queden distintos.
- **Asistencias**: la tabla tiene RLS activado y ninguna política, o sea que desde el navegador no se puede leer ni escribir directo. Todo pasa por funciones `security definer` que validan con `auth.uid()` quién llama y qué puede hacer.
- **Cumpleaños**: RLS filtra filas, no columnas. Para que un protagonista vea el cumpleaños de sus compañeros sin ver su DNI, correo ni año de nacimiento, `cumples_de_mi_rama` devuelve solo nombre, apellido, mes y día.
- **Guards**: `authGuard` y `adminGuard` cuidan las pantallas, pero la seguridad real está en Supabase (RLS y funciones); los guards solo evitan mostrar una pantalla que igual no podría cargar datos.

## Convenciones y decisiones del código

- **Un solo cliente de Supabase**: lo crea `SupabaseService`; los componentes no llaman a Supabase directo, todo pasa por los servicios.
- **Cambios al instante con rollback**: en cuotas y asistencia la pantalla se actualiza primero y vuelve atrás si la base responde un error.
- **Guards = UX, no seguridad**: la autoridad está en las políticas RLS, las funciones `security definer` y las Edge Functions, que validan al llamador.
- **Roles y ramas repetidos**: las listas viven en `crear-usuario` y en el front (`usuario-form`, `avisos`, `mi-rama`, `asignar-rol`). Si se agrega un rol o una rama hay que actualizar todos esos lugares.
- **Ciclo de cuotas fijo**: marzo a diciembre (`mesesCiclo` en `mis-cuotas` y `MESES` en `cuotas`); enero y febrero no se muestran.
- **Montos**: Postgres devuelve los `numeric` como string, así que los servicios los convierten a `number` antes de usarlos.
- **Fechas**: las utilidades están en `shared/utils/fechas.ts`. Los cumpleaños se repiten por mes y día; el 29/2 se muestra el 28/2 en años no bisiestos.
- **Campanita**: la última vez que se abrió se guarda en `localStorage` con la clave `notificaciones-vistas-<id de usuario>`.
- **`cuotas.mock.ts`**: datos de ejemplo (`PAGOS_MOCK`) que hoy no se usan en la app; sirven para pruebas o maquetas.
- **Edge Functions**: las tres tienen `Verify JWT = false` en `config.toml`. `login-dni` se ejecuta sin sesión; las otras dos validan al llamador con `auth.getUser()`.
- **SQL**: las funciones van con `security definer`, `search_path = public` y `grant execute` solo a `authenticated`.

## Experiencia de uso

- **Panel por rol**: el mismo panel `/app` muestra secciones distintas según el rol (el educador ve "Mi rama" y no ve cuotas; el protagonista ve "Mis eventos", "Mi equipo", "Perfil" y "Ayuda").
- **Inicio**: saludo, próximo evento, próxima cuota a pagar con el monto vigente y los últimos avisos. En el protagonista la flecha del próximo evento lleva a "Mis eventos" para responder rápido; en el educador lleva al Calendario.
- **Calendario**: grilla de 6 semanas; los eventos de varios días aparecen en cada día. Los cumpleaños se repiten todos los años y los del 29/2 se festejan el 28/2 los años no bisiestos. Si la función de cumpleaños no existe todavía, el calendario sigue andando sin ellos.
- **Mis eventos**: próximos eventos generales y de la rama con el estado de asistencia; se responde "Voy"/"No voy" sin salir de la sección.
- **Mi equipo**: solo lectura; muestra compañeros y roles (guía/subguía) sin DNI ni correos. Depende de que se haya corrido `mi_equipo.sql`.
- **Guía rápida**: preguntas frecuentes con accesos directos a Mis cuotas, Calendario, Perfil y Mis eventos.
- **Cambios al instante**: al marcar una cuota o responder "voy", la pantalla cambia antes de que conteste la base; si la base falla, vuelve a como estaba y avisa.
- **Notificaciones**: la campanita marca como nuevas las que aparecieron desde la última vez que se abrió (se guarda por usuario en el navegador) y al tocar una lleva a la sección que corresponde.
- **Avisos y errores**: un modal con el resultado de cada acción y una pantalla de carga mientras se espera.
- **Historia**: `/historia` muestra una línea de tiempo pública con los hitos del grupo (fecha, título, descripción y foto opcional), del más antiguo al más nuevo. El admin los carga desde "Historia" en su panel; la portada y el menú enlazan a la página.
- **Mobile**: el sidebar pasa a una barra superior con altura fija y el menú se fija abajo con altura constante; Mis eventos, Mi equipo y Ayuda se agrupan en "Más", mientras Perfil queda en la barra para no repetir el icono de Calendario.

## Diagramas

### Arquitectura

```mermaid
flowchart LR
    N[Navegador<br>Angular 21] -- páginas --> V[Vercel]
    N --> P[pages/<br>home, login, admin, usuario]
    P --> C[components/]
    P --> S[services/]
    C --> S
    S --> SB[supabase-service<br>cliente supabase-js]
    SB -- select / insert / update --> DB[(PostgreSQL<br>tablas con RLS)]
    SB -- rpc --> SQL[Funciones SQL<br>asistencias, cumpleaños]
    SQL --> DB
    SB -- functions.invoke --> EF[Edge Functions<br>login-dni, crear-usuario,<br>actualizar-mi-perfil]
    EF -- service_role --> DB
    EF --> AUTH[Supabase Auth]
    SB -- sesión --> AUTH
```

### Inicio de sesión con DNI

```mermaid
sequenceDiagram
    participant U as Usuario (login)
    participant A as AuthService
    participant F as Edge Function login-dni
    participant DB as perfiles
    participant AU as Supabase Auth
    U->>A: DNI y contraseña
    A->>F: functions.invoke('login-dni')
    F->>DB: busca el correo de ese DNI (solo activos)
    DB-->>F: correo
    F->>AU: signInWithPassword(correo, contraseña)
    AU-->>F: sesión
    F-->>A: access_token y refresh_token
    A->>AU: setSession(tokens)
    A->>DB: carga rol, rama y nombre del perfil
    A-->>U: redirige a /admin o /app según el rol
```

### Confirmar asistencia

```mermaid
sequenceDiagram
    participant P as Protagonista (calendario)
    participant E as EventosService
    participant R as responder_asistencia()
    participant DB as asistencias
    P->>E: "Voy"
    Note over P: el botón cambia al instante
    E->>R: rpc(p_evento, 'voy')
    R->>R: valida rol, rama del evento y que no haya terminado
    R->>DB: inserta o pisa la respuesta
    R-->>E: ok
    Note over P: si falla, vuelve a como estaba y muestra el error
```

### Datos principales

```mermaid
classDiagram
    Rama "1" --> "*" Perfil
    Rama "1" --> "*" Equipo
    Equipo "1" --> "*" Perfil : integrantes
    Perfil "1" --> "*" Cuota
    Perfil "1" --> "*" Asistencia
    Evento "1" --> "*" Asistencia
    class Perfil { dni; nombre; apellido; email; fecha_nacimiento; rol; rama; rol_equipo; activo }
    class Cuota { year; month; paid; paid_at; amount }
    class Evento { titulo; tipo; fecha; fecha_fin; hora; lugar; rama }
    class Asistencia { respuesta; actualizado }
    class Aviso { titulo; texto; rama; importante }
    class CuotasConfig { year; amount; vigente_desde }
```

`rama` en `Evento` y `Aviso` vale `null` cuando es para todo el grupo. Los roles son `protagonista`, `educador` y `admin`, y las ramas `manada`, `unidad`, `caminantes` y `rover`.

## Resultados y mejoras

- El sitio cubre los tres roles con un panel propio, con login por DNI y las operaciones delicadas (crear usuarios, cambiar correo o contraseña) del lado del servidor.
- Desafíos:
  - Iniciar sesión con DNI cuando Supabase Auth solo acepta correos, sin exponer los correos al navegador.
  - Mostrar datos de otros integrantes (cumpleaños, asistencia) sin abrir la tabla `perfiles` entera, con funciones SQL que devuelven solo lo necesario.
  - Mantener el correo igual en Auth y en `perfiles` aunque falle uno de los dos guardados.
- Pendientes:
  - Editar un usuario desde el panel de admin todavía no guarda los cambios.
  - Guardar en `supabase/sql/` el SQL de todas las tablas y políticas, para poder recrear la base desde el repo.
  - Bajar el tamaño del bundle inicial (hoy supera el presupuesto de 500 kB que marca Angular).

### Notificaciones push (implementado)

- **Cuándo**: solo avisos nuevos y eventos nuevos; no hay recordatorios de cuotas ni cumpleaños.
- **Activación**: un botón en Mi perfil y otro en el sidebar del panel admin (el admin no tiene Mi perfil). El permiso se pide solo desde el clic del usuario.
- **Service worker**: `public/sw.js`, mínimo (`push` y `notificationclick`), sin Angular PWA ni caché offline. `public` está agregado a `assets` en `angular.json` para que se publique en la raíz.
- **Envío**: best-effort al crear avisos/eventos. Si la Edge Function falla, la operación principal ya se guardó y sigue normal.
- **Supabase**: la tabla `push_subscriptions` tiene RLS y solo se escribe desde `registrar-push`; `enviar-push` valida que quien llama sea admin, filtra por rama (null = todos) y descarta suscripciones vencidas.
- **Limitaciones**: en iOS el push web requiere que la página esté agregada a la pantalla de inicio (iOS 16.4+).

Para configurarlo en otro proyecto:

1. Generar el par VAPID con `npx web-push generate-vapid-keys`.
2. Poner la clave pública en `vapidPublicKey` de ambos archivos de `src/environments/`.
3. Guardar la privada como secreto: `supabase secrets set VAPID_PUBLIC_KEY='...' VAPID_PRIVATE_KEY='...' VAPID_SUBJECT='mailto:tu-correo@dominio.com'`.
4. Correr `supabase/sql/push_subscriptions.sql` y subir `registrar-push` y `enviar-push` (Verify JWT desactivado).

Ninguna clave privada se guarda en el repo.
