# Base de datos (Supabase)

Proyecto `hvkfnijjeuqwwavthbxa` (São Paulo). La CLI está linkeada. **Nada se crea con clics en el panel de Supabase:** todo es SQL versionado en `migrations/`.

## Cómo hacer un cambio

1. `npx supabase migration new <nombre_en_español>` crea el archivo en `migrations/`.
2. Escribir el SQL. Toda tabla nueva necesita:
   - `GRANT` explícitos a `authenticated` (el proyecto **no** expone tablas nuevas solas: sin GRANT, supabase-js da "permission denied").
   - Políticas RLS (la RLS se activa sola en tablas nuevas, pero sin políticas nadie ve nada).
   - Nada para `anon`, salvo que haga falta de verdad.
3. Si toca `auth` o `storage`, revisar que `tests/integracion/apoyo/baseTemporal.js` tenga lo que usa (las pruebas aplican TODAS las migraciones a una base en memoria).
4. `npm test` (prueba las migraciones en la base temporal).
5. `npx supabase db push --linked --dry-run` muestra qué se aplicaría. Después, **con el OK del usuario**, `npx supabase db push --linked --yes` aplica en la base real.
6. Aplicar la migración **antes** de subir el código que la usa (Vercel despliega solo al hacer push).

Consultas de solo lectura sobre la base real: `npx supabase db query --linked --read-only "select …"`. Para escribir hace falta `--yes` y el OK del usuario.

## Trampas conocidas

- Un valor nuevo de un `enum` no se puede usar en la misma transacción en la que se agrega: va en una migración aparte (ver `20261127120000_rol_tecnico_superior.sql`). En las comparaciones de rol se usa texto.
- Las funciones de ayuda de las políticas viven en el esquema `private` (no expuesto), son `SECURITY DEFINER` y fijan `search_path`. Así las políticas preguntan el rol sin recursión.
- Toda función `SECURITY DEFINER` en `public` tiene que verificar adentro el rol (`exigir_administrador`, `exigir_cuerpo_tecnico`, `exigir_superior`) o el secreto.
- En Postgres, un DELETE con WHERE exige poder VER la fila. Por eso el administrador tiene política de lectura sobre el bucket `avatares`.
- Supabase devuelve como mucho 1000 filas por pedido: usar `src/lib/data/leerTodo.js`.

## Mapa del modelo

| Tema | Tablas | Notas |
|---|---|---|
| Personas | `perfiles` | `auth_user_id` nullable (staff y jugadores sin login). `usuario` = el login. `estado` activo/inactivo (calculado por divisiones). `acceso_bloqueado` (no puede entrar a la app; ver `docs/seguridad.md`). Nombre único sin importar mayúsculas/tildes (`private.nombre_normalizado`). Vista `plantel` (id, nombre, posición, foto) para que el jugador vea alineaciones. Foto: `foto_path` en el bucket público `avatares` con nombre aleatorio; si falla, se ven las iniciales. El administrador sube a la raíz del bucket; cada persona puede subir, ver y borrar solo en `propias/<su perfil>/` (desde 2026-12-16). |
| Divisiones | `divisiones`, `division_integrantes` | Ver `docs/divisiones.md`. |
| Mediciones | `fuerza_tests` (tipo pecho/sentadilla), `pliegues` (IMC calculado, `peso_ideal`), `pesos`, `resistencia_tests` | Un registro por persona, tipo y día (`unique (perfil_id, tipo, fecha_test)` en fuerza; `(perfil_id, fecha)` en pliegues y pesos; `(perfil_id, prueba, fecha)` en resistencia). El técnico edita solo a su gente actual. |
| Encuestas | `wellness`, `post_partido`, `post_partido_golpes` | Escribe el jugador (`perfil_id` por defecto = el suyo). `guardar_post_partido()`. |
| Partidos del club | `partidos_hacoaj` + `_jugadores`, `_goles`, `_cambios`, `_tarjetas`, `_multimedia` | Solo escribe el administrador, con `guardar_partido_hacoaj`. `partido_torneo_id` → `torneo_partidos`. |
| Torneo (scraper) | `torneo_*` (equipos, jugadores, jugador_equipo, partidos, apariciones, goles, cambios, tarjetas, posiciones, goleadores, proximos), `scraper_estado` | Solo lectura para la app; escribe el usuario `scraper`. Totales con `torneo_plantel`, `torneo_stats_equipo`, `torneo_rankings`. |
| Otros | `eventos_calendario`, `page_views`, `push_suscripciones` | Ver `docs/integraciones.md`. |
| Privado | `private.secretos_tareas`, `private.tareas_diarias` | Secreto del cron (solo sha256) y días ya avisados. |

## Funciones públicas (RPC) y quién puede llamarlas

| Función | Quién | Para qué |
|---|---|---|
| `agregar_jugador`, `editar_jugador`, `eliminar_jugador`, `cambiar_acceso` | Administrador | Personas y cuentas de login |
| `division_agregar`, `division_sacar` | Técnico superior y administrador (Prueba: solo administrador) | Mover integrantes |
| `crear_jugador_en_division` | Cuerpo técnico (en una división que puede editar) | "Nuevo jugador" de Cargar datos |
| `guardar_tests_fuerza` | Cuerpo técnico | Cargar datos (tests + pesaje) |
| `guardar_partido_hacoaj` | Administrador (SECURITY INVOKER, lo limita la RLS) | Cargar partido |
| `guardar_post_partido` | Jugador (lo suyo) | Encuesta post partido |
| `completar_mis_datos` | Jugador (solo su perfil, solo lo vacío) | Formulario "Completá tus datos" |
| `cambiar_mi_foto` | Cualquiera con sesión (solo su perfil, solo archivos de su carpeta `propias/`) | Mi foto / Foto de perfil |
| `registrar_suscripcion_push`, `quitar_suscripcion_push` | Cualquiera con sesión (lo suyo) | Avisos push del dispositivo |
| `push_destinatarios`, `push_resumen_jugadores`, `push_quitar_vencidas` | Cuerpo técnico | Envío de avisos |
| `tareas_cumples_pendientes`, `tareas_marcar_hecha`, `tareas_quitar_vencidas` | Sin sesión, con `p_secreto` = `CRON_SECRET` | Cron de cumpleaños |
| `torneo_plantel`, `torneo_stats_equipo`, `torneo_rankings` | Cualquiera con sesión (SECURITY INVOKER) | Totales del torneo |

Funciones de gestión de cuentas (`agregar_jugador`, `editar_jugador`, `eliminar_jugador`) escriben en `auth.users`/`auth.identities` con bcrypt de pgcrypto. Si Supabase cambia el esquema `auth`, son lo primero a revisar.

## Opciones del proyecto

Data API activada. "Automatically expose new tables" **desactivado**. "Enable automatic RLS" activado. Registro público: **todavía activo, hay que apagarlo** (ver `docs/seguridad.md`).
