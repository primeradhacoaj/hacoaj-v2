# Seguridad

## Qué nunca va al repo

- Cualquier `.env*`, claves `*.pem`, `service_account.json`.
- La `service_role key` de Supabase (la app no la usa: todo pasa por la sesión del usuario y la RLS).
- Tokens de terceros, contraseñas y **datos personales reales** (nombres de jugadores, DNI, fechas de nacimiento). En ejemplos y pruebas se usan datos ficticios. Excepción decidida por el usuario: los nombres de los dos responsables del proyecto, en el `CLAUDE.md` general.
- Los archivos con datos reales de la importación están en `.gitignore`: `scripts/importar/equivalencias.json`, `juveniles_decisiones.json`, `accesos_juveniles.py`, `entradas/` y `salida/`.

El repo es **privado** (confirmado). Por eso los PDF del club (`public/rutinas/`) están versionados. Si el repo pasa a ser público, el usuario avisa y hay que sacarlos (por ejemplo, a Supabase Storage con acceso restringido).

Tener los datos personales en la base y en archivos locales está permitido (lo confirmó el usuario). La regla es no subirlos al repo.

Si una clave se sube por error, se considera comprometida: hay que revocarla y generar otra. Borrarla en un commit posterior no alcanza.

## Cómo está protegida la app

- **RLS en todas las tablas.** La excepción a propósito es la vista `plantel`, que expone solo id, nombre, posición y foto. El anónimo no lee nada. El esquema `private` no está expuesto en la API.
- Toda función `SECURITY DEFINER` de `public` verifica el rol o el secreto y fija `search_path`.
- Se quitaron `TRUNCATE`, `TRIGGER` y `REFERENCES` a `anon`/`authenticated` (TRUNCATE ignora la RLS).
- Bucket `avatares`: los archivos tienen nombre aleatorio (la URL no se adivina) y solo el administrador sube o borra (PNG, JPEG o WebP de hasta 1 MB).
- `src/proxy.js` manda a `/login` a quien no tiene sesión. Quedan abiertos `/`, `/login`, `/pago/` y `/api` (cada API verifica por su cuenta).
- Cabeceras de seguridad y CSP en `next.config.mjs` (solo en producción). Un servicio externo nuevo se tiene que agregar ahí.
- Nadie puede cambiarse a sí mismo el rol o el estado ni eliminarse.
- Las contraseñas nunca se pueden ver (la v1 las mostraba): solo se restablecen.

## Bloquear el acceso (migración `20261207120000_bloquear_acceso.sql`)

- Columna `perfiles.acceso_bloqueado` (independiente de `estado` y de las divisiones). Se cambia desde Jugadores → Editar → "Puede entrar a la app" (solo administrador) con `public.cambiar_acceso(p_perfil, p_habilitado)`: exige administrador, que la persona tenga usuario y que no sea uno mismo.
- Trigger `perfiles_acceso` → `private.sincronizar_acceso()` (corre también ante un UPDATE directo): pone `auth.users.banned_until` (+100 años) o lo limpia, borra `auth.sessions` y las `push_suscripciones` de la persona.
- `private.rol_actual()` y `private.perfil_id_actual()` ignoran perfiles bloqueados: con un token todavía válido (hasta 1 h) la RLS no le entrega nada. `SesionProvider` cierra la sesión si lee `acceso_bloqueado = true`.
- Login de una cuenta bloqueada: Supabase responde `user_banned` → `iniciarSesion` muestra `MENSAJE_SIN_ACCESO` (`src/lib/data/usuarios.js`).
- No borra datos: el panel sigue viendo a la persona según su plantel. Se rehabilita con el mismo usuario y contraseña.
- Tarjeta de Jugadores: "Sin acceso a la app" (`accesoBloqueado` en `obtenerJugadoresPanel`).
- Pruebas: `tests/integracion/bloquearAcceso.test.js`.

## Decisiones del usuario (2026-12-07)

- **Nivel de riesgo aceptado:** la app no maneja datos críticos. Las contraseñas iniciales de los juveniles (definidas por el usuario) no se obligan a cambiar; cada uno puede cambiarla desde Ajustes si quiere. No proponer de nuevo forzar el cambio.
- **Un solo administrador** (el usuario). Si pierde su contraseña, se restablece a mano en Supabase (Authentication → Users). No crear otra cuenta de administrador sin que lo pida.

## Pendiente (lo hace el usuario)

- Supabase → Authentication → Sign In / Providers: apagar "Allow new users to sign up" (`disable_signup` hoy está en `false`). No afecta a la app. Comprobarlo con `GET /auth/v1/settings`.
- La v1 tiene `vapid_private.pem` en el historial de su repo. No copiarlo acá. La v2 usa claves nuevas.
