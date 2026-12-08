@AGENTS.md

# CLAUDE.md — Hacoaj v2

## Qué es

**Hacoaj Fútbol**: aplicación web del club Hacoaj para jugadores y cuerpo técnico: mediciones físicas (fuerza, pliegues, peso, resistencia), encuestas, rutinas, datos del torneo Promocional (Primera D), calendario, notificaciones y gestión del plantel. Maneja varias divisiones: **Primera D, 4ta AFA, 5ta AFA y 6ta AFA**.

**Lo importante es Hacoaj, no Primera D** (decidido 2026-12-08): la app nació para Primera D pero hoy es de todos los planteles de fútbol del club. Nombre: "Hacoaj Fútbol". Ningún texto ni logo general (login, barras, títulos, pies) dice "Primera D" ni usa el logo del Promocional; eso queda solo donde el contenido ES de Primera D (Torneo/Promocional, Cargar partido) o cuando se muestra la división real de la persona.

**La v2 es la versión original y la única que vale.** Nació como reescritura de una v1 (Flask + Google Sheets, en `C:\Users\Saroka\Downloads\Primera D`, repo `primeradhacoaj/hacoaj`), que ya quedó superada: sus datos están migrados y no se toca. **La v1 queda como backup:** si aparece un error en la v2 (como pasó con el dashboard de análisis), se consulta la v1 para ver cómo funcionaba y comparar. Fuera de eso, no manda.

- Repo: `primeradhacoaj/hacoaj-v2` (**privado**). Producción: **`hacoaj-futbol.vercel.app`** (deploy automático al hacer push a `main`; la dirección vieja `hacoaj-v2.vercel.app` redirige a la nueva).
- Stack: Next.js 16 (App Router, **JavaScript**, CSS Modules) + Supabase (Postgres con RLS, Auth, Storage) + Vercel + GitHub Actions. Todo en planes gratuitos.
- Estado: **en producción y completo.** Lo que falta está en `docs/pendientes.md`.

## Quiénes

- **Quien trabaja con Claude** es jugador de Primera D y, a la vez, quien creó el proyecto: es **administrador** de la app y tiene acceso a todo. Define la lógica; Claude escribe el código.
- **Federico Saroka:** desarrollador técnico.
- **Daniel Cajarabilla ("Chano"):** desarrollador metodológico, del lado del entrenamiento. Escribe los comentarios del entrenador y define el peso ideal; la cuenta compartida del cuerpo técnico figura como suya (`cuerpotecnico`, técnico superior).

## Dónde está cada cosa (leer antes de trabajar en ese tema)

| Si vas a… | Leé |
|---|---|
| Entender un recorrido paso a paso (login, cargar datos, encuestas, notificaciones, cron, publicar un cambio…), por actor | `docs/flujos.md` |
| Entender cómo se conectan Vercel, Supabase, GitHub y las variables de entorno | `docs/arquitectura.md` |
| Escribir o cambiar código (carpetas, capas, costumbres, piezas compartidas) | `docs/codigo.md` |
| Tocar cualquier cosa que dependa del plantel, de los roles o de quién ve qué | `docs/divisiones.md` |
| Tocar fuerza, pliegues, resistencia (Yo-Yo), encuestas o partidos | `docs/reglas-deportivas.md` |
| Armar o cambiar una pantalla | `docs/diseno.md` |
| Notificaciones push, cron de cumpleaños, scraper, PWA, analytics | `docs/integraciones.md` |
| Secretos, datos personales, permisos | `docs/seguridad.md` |
| Saber qué falta o qué hay que preguntarle al DT | `docs/pendientes.md` |
| Saber por qué algo es como es (qué se hizo y cuándo) | `docs/historial.md` |

Además, cada carpeta importante tiene su propio `CLAUDE.md`, que se carga solo al trabajar ahí: `supabase/`, `src/app/(jugador)/`, `src/app/(tecnico)/`, `src/app/(tecnico)/panel/analisis/`, `scripts/importar/`, `scraper/`, `tests/`.

## Reglas de trabajo (siempre)

- **No hacer commit ni push sin que el usuario lo confirme**, salvo que diga explícitamente algo como "subilo" o "guardá los cambios en GitHub".
- **No aplicar migraciones ni escribir en la base real sin su OK.** Primero `--dry-run` o simulacro.
- **Nada que cueste plata.** Si algo puede tener costo, frenar y consultar.
- Trabajar de a un paso. Antes de crear un componente o una ruta, buscar si ya existe uno parecido.
- Respetar el sistema de diseño de la v2 (ver `docs/diseno.md`). Una pantalla nueva sigue el estilo de las existentes de su sección. No cambiar el diseño de lo que ya existe sin preguntar.
- Antes de escribir código de Next.js, leer la guía en `node_modules/next/dist/docs/` (esta versión cambió cosas).
- Una regla nueva importante lleva su prueba (`npm test`).
- **Al terminar algo o tomar una decisión, actualizar la documentación:** el doc del tema o el `CLAUDE.md` de la carpeta (lo que vale hoy), `docs/pendientes.md` (sacar o agregar) y una línea en `docs/historial.md`. No volver a mezclar historia con reglas en este archivo.

## Seguridad (siempre)

Nunca subir al repo: `.env*`, `*.pem`, claves o tokens, contraseñas ni **datos personales reales** (nombres de jugadores, DNI). Tenerlos en la base o en archivos locales ignorados por git está permitido. Detalle en `docs/seguridad.md`.

## Forma de responder

- Español rioplatense.
- Explicar simple y directo: el usuario está aprendiendo y no programa. El usuario define la lógica y Claude escribe el código. Sin jerga innecesaria.
- Cuando haya varias opciones, recomendar una.
- Si hay riesgo de romper algo, avisar antes.
- Al proponer cambios, decir qué archivos se tocan.
