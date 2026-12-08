# Arquitectura

Documento de referencia técnica para quien modifique el sistema (pensado para un modelo de lenguaje: preciso y con rutas exactas). Restricción global: **todo en planes gratuitos** hasta que el usuario decida otra cosa.

## Componentes y responsabilidades

| Componente | Rol | Código / configuración |
|---|---|---|
| Next.js 16 (App Router, JS) en **Vercel** | Toda la app: páginas (RSC + Client Components), Route Handlers `/api/*`, Server Functions, proxy de sesión, cron | `src/`, `next.config.mjs` (CSP y cabeceras), `vercel.json` (cron) |
| **Supabase Postgres** | Fuente única de verdad. Autorización completa por RLS + funciones SQL | `supabase/migrations/*.sql` |
| **Supabase Auth** | Login usuario/contraseña. Email sintético `usuario@hacoaj.test` | `src/lib/data/usuarios.js`, funciones SQL `agregar_jugador` / `editar_jugador` |
| **Supabase Storage** | Bucket público `avatares` (fotos, nombre aleatorio) | migración `20261004161522_fotos_de_perfil.sql` |
| **GitHub** `primeradhacoaj/hacoaj-v2` (privado) | Código + CI (`pruebas.yml`) + scraper programado (`scraper-liga.yml`, `scraper-sintesis.yml`) | `.github/workflows/`, `scraper/` |
| Servicios push de los navegadores | Notificaciones (Web Push + VAPID) | `src/lib/push.js` (cliente), `src/lib/pushServidor.js` (envío) |

Producción: **`https://hacoaj-futbol.vercel.app`** (rama `main`; desde 2026-12-08). La dirección original `hacoaj-v2.vercel.app` sigue existiendo pero redirige (308) a la nueva: se configura en Vercel → proyecto `hacoaj-futbol` → Settings → Domains (no desde la sección Domains de la cuenta: ahí Vercel ofrece "reclamar" todo `vercel.app`, que no corresponde). El proyecto de Vercel se llama `hacoaj-futbol` (renombrado el 2026-12-08); el repo de GitHub sigue siendo `hacoaj-v2`. Renombrar el proyecto NO cambia la dirección: hay que agregar el dominio. Cada rama/PR tiene un preview en Vercel. No hay dominio propio (costaría plata; queda `vercel.app` hasta que el usuario decida). **Si cambia el dominio, la app instalada, las sesiones y todas las suscripciones push quedan atadas al dominio viejo:** hay que reinstalar, volver a entrar y volver a activar los avisos.

Cuentas: GitHub, Vercel y Supabase están a nombre de la cuenta del club `primeradhacoaj@gmail.com`. Supabase: proyecto `hvkfnijjeuqwwavthbxa` (región São Paulo).

## Principio de diseño: la base autoriza, la app presenta

- La app **nunca** usa la `service_role key`. Toda consulta va con la sesión del usuario (cookies → JWT) y la RLS decide qué filas existen para él.
- Escrituras compuestas o que necesitan validar rol → funciones SQL llamadas con `supabase.rpc()`:
  - `SECURITY INVOKER` cuando alcanza con la RLS (ej. `guardar_partido_hacoaj`, `guardar_post_partido`).
  - `SECURITY DEFINER` + `exigir_*()` adentro cuando hay que tocar algo que el usuario no ve (ej. `agregar_jugador` escribe en `auth.users`; `division_agregar`).
- Tareas sin usuario (cron) → funciones que exigen `p_secreto` = `CRON_SECRET`; la base guarda solo su sha256 (`private.secretos_tareas`). Llamada vía `src/lib/rpcConSecreto.js`.
- La app filtra solo **qué se muestra** (ej. qué división está elegida). Si un filtro de la app falla, la RLS igual impide ver datos ajenos.
- Ayudantes de autorización en el esquema `private` (no expuesto por la API): `rol_actual()`, `perfil_id_actual()`, `divisiones_visibles()`, `perfiles_visibles()`, `perfiles_editables()`, `es_cuerpo_tecnico()`, `ve_todas_las_divisiones()`, `es_de_prueba()`. Ver `docs/divisiones.md`.

## Flujo de un pedido

1. **Proxy** (`src/proxy.js` → `src/lib/supabase/proxy.js` `updateSession`): en cada request que no sea estático, crea un cliente con las cookies, llama a `auth.getClaims()` (valida el JWT y lo refresca). Sin sesión y ruta no pública → redirect a `/login`. Rutas públicas: `/`, `/login`, `/api/*` (cada handler se autentica solo). El matcher excluye `_next`, imágenes, PDF de `/rutinas`, `sw.js`, `manifest.webmanifest`, `offline.html`.
2. **Layout de grupo**: `(jugador)/layout.js` y `(tecnico)/layout.js` envuelven en `<Guardia roles=[…]>` (componente cliente: redirige si el rol no corresponde). Es solo UX; la seguridad es la RLS.
3. **Datos**, dos patrones según la pantalla:
   - **Server Component** (la mayoría del panel y el torneo): `page.js` async → `const supabase = await createClient()` (`@/lib/supabase/server`) → función de `src/lib/data/*` → props a componentes cliente.
   - **Client Component** (las pantallas de mediciones del jugador, por ejemplo `MiFuerza`, `HistorialResistencia`): `useEffect` → función de `src/lib/data/*` con `createClient()` de `@/lib/supabase/client` (o sin parámetro, cuando la función crea el cliente adentro).
4. **Sesión en el navegador**: `SesionProvider` (`src/components/SesionProvider.js`) escucha Auth y carga `perfiles` (id, nombre, rol, posición, pierna, foto) + divisiones abiertas → `useSesion()`.
5. **Estado de UI en el servidor**: la división elegida en el panel vive en la cookie `division`; `obtenerDivisiones()` (`src/lib/data/divisiones.js`, `cache()` de React, solo servidor) la resuelve. Se cambia con la Server Function `elegirDivision` + `refresh()`.
6. **Mutaciones**: desde componentes cliente, con `rpc()` o `insert/update` vía `src/lib/data/*`, y después `router.refresh()` o recarga local del estado.

## Route Handlers (`src/app/api/`)

| Ruta | Autenticación | Qué hace |
|---|---|---|
| `GET /api/calendario` | Sesión (401 si no hay) | Eventos del mes (cumpleaños, partidos, testeos, eventos propios) |
| `POST /api/push/enviar` | Sesión de técnico/superior/admin (`push_destinatarios` lo valida en la base) | Envía push con `web-push`; borra suscripciones 404/410 |
| `GET /api/cron/cumples` | `Authorization: Bearer CRON_SECRET` (lo manda Vercel) | Aviso diario de cumpleaños. `?simular=1` no envía |

## Procesos programados

| Proceso | Dónde corre | Cuándo | Escribe en |
|---|---|---|---|
| Aviso de cumpleaños | Cron de Vercel (`vercel.json`) | 10:30 UTC diario (puede atrasarse hasta 1 h) | `private.tareas_diarias` + envía push |
| Scraper liga | GitHub Actions | ~05:07 ART | `torneo_posiciones`, `torneo_goleadores`, `torneo_proximos` |
| Scraper síntesis | GitHub Actions | ~06:13 ART | `torneo_partidos`, `torneo_apariciones`, goles, cambios, tarjetas |

El scraper usa un rol de Postgres propio (`scraper`, migración `20261004232532_scraper.sql`) con permisos solo sobre `torneo_*` y `scraper_estado`, conectado por `SCRAPER_DB_URL`. Va en GitHub Actions porque tarda más de lo que permite una función de Vercel.

## Variables de entorno

En `.env.local` (no versionado) y en Vercel → Settings → Environment Variables. **Nunca en el repo.**

| Variable | Uso | Notas |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clientes de Supabase | Públicas (las protege la RLS). Se graban en el build: tras cambiarlas, redeployar |
| `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Firmar push | La clave pública está en `src/lib/push.js` |
| `CRON_SECRET` | Cron + `rpcConSecreto` | La base guarda solo el sha256 |
| `SCRAPER_DB_URL` | Scraper | Secreto de GitHub Actions + `scraper/.env.scraper` local |

## Despliegue y cambios

- `git push` a `main` → GitHub Actions corre `npm test` + E2E, y Vercel construye y publica. No hay pasos manuales ni una puerta entre los dos: Vercel publica aunque fallen las pruebas.
- **Los cambios de base no se despliegan solos.** Se aplican con la CLI (`npx supabase db push --linked`, ver `supabase/CLAUDE.md`) **antes** de pushear código que dependa de ellos. Las migraciones tienen que ser compatibles con el código que está en producción en ese momento.
- Un servicio externo nuevo (scripts, imágenes, iframes, `fetch` a otro dominio) se tiene que sumar a la CSP en `next.config.mjs` (solo se aplica en producción).
- `src/proxy.js` es el `middleware` de versiones anteriores de Next: en Next 16 se llama así.

## Límites del plan gratuito a tener en cuenta

- **Supabase:** pausa el proyecto tras ~7 días sin actividad (hoy no pasa: el cron y el scraper lo usan a diario). **Sin backups descargables**; el usuario decidió no armar un respaldo por ahora (2026-12-07). Base de 500 MB y 1 GB de Storage.
- **Vercel:** el cron diario puede correr con hasta una hora de atraso. Las funciones tienen límite de duración.
- **GitHub Actions:** los cron programados se atrasan. Minutos gratis de sobra para este uso.

## La v1 (backup)

Flask + Google Sheets + PythonAnywhere, en `C:\Users\Saroka\Downloads\Primera D` (repo `primeradhacoaj/hacoaj`). Superada por la v2: datos migrados, no se modifica. Uso: referencia para diagnosticar errores de la v2 (comparar cálculos y pantallas). Lógica del servidor en `app.py`; pantallas en `templates/`; correspondencia pantalla v2 ↔ template v1 en `docs/diseno.md`. Contiene archivos con secretos (`service_account.json`, `vapid_private.pem`): no copiarlos a la v2.
