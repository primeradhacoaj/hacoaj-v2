# Hacoaj v2

Aplicación web del plantel de Primera D de Hacoaj. Permite a jugadores y cuerpo técnico consultar y cargar información físico-deportiva: mediciones de fuerza, pliegues, peso, rutinas, estadísticas y datos del torneo.

Esta es la segunda versión de la aplicación, reconstruida con tecnologías modernas.

## Stack

- [Next.js](https://nextjs.org) (App Router) y React
- JavaScript
- Supabase (base de datos, autenticación y archivos)
- Vercel (despliegue)

La documentación técnica está en `CLAUDE.md` (mapa general) y en la carpeta `docs/`. Los recorridos de cada tarea (jugador, cuerpo técnico, administrador y procesos automáticos), con diagramas, están en [`docs/flujos.md`](docs/flujos.md).

## Cómo correrlo en local

Requisitos: [Node.js](https://nodejs.org) LTS.

```bash
npm install
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000).

Otros comandos: `npm run build` (compilar) y `npm run lint` (revisar el código).

## Pruebas automatizadas

```bash
npm test            # unitarias y de integración
npm run test:watch  # las mismas, repitiéndose al guardar
npx playwright install chromium  # solo la primera vez
npm run test:e2e    # recorridos en un navegador real
```

| Tipo | Carpeta | Qué cubre |
|---|---|---|
| Unitarias | `tests/unitarias` | Cálculos de fuerza y pliegues, reglas de carga de partidos, validación de encuestas y notificaciones |
| Integración | `tests/integracion` | Protección de rutas, API internas y permisos por rol en la base (RLS y funciones) |
| E2E | `tests/e2e` | Acceso sin sesión y validación del login en Chromium |

Las pruebas **no usan datos reales ni necesitan credenciales**. Las de permisos aplican las migraciones de `supabase/migrations` a una base PostgreSQL temporal en memoria (PGlite), y las E2E apuntan a una dirección de Supabase inexistente.

GitHub Actions las ejecuta en cada push a `main` y en cada pull request (`.github/workflows/pruebas.yml`).

## Variables de entorno

Las credenciales se guardan en un archivo `.env.local` (no versionado) y, en producción, en las variables de entorno de Vercel. Nunca van en el código.

## Seguridad: qué NO debe subirse al repositorio

Nunca hacer commit de:

- Archivos `.env` y `.env.local` (cualquier `.env*`).
- Claves privadas (`*.pem`), como la clave privada VAPID de las notificaciones push.
- Credenciales de Google (`service_account.json`).
- La `service_role key` de Supabase, que da acceso total a la base de datos.
- Tokens o claves de APIs de terceros (por ejemplo, pagos).
- Contraseñas y datos personales reales de jugadores.

Notas:

- Las variables que empiezan con `NEXT_PUBLIC_` se envían al navegador y son visibles para cualquiera. Solo usar ese prefijo para valores públicos (por ejemplo, la URL y la `anon key` de Supabase, protegidas por políticas RLS).
- Si una clave se sube por error, considerarla comprometida: revocarla y generar una nueva. Borrar el archivo en un commit posterior no alcanza, porque queda en el historial.

Estas reglas están reflejadas en el `.gitignore`.
