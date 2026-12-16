# Pruebas automáticas

| Comando | Qué corre |
|---|---|
| `npm test` | Vitest: `unitarias/` e `integracion/` |
| `npm run test:watch` | Lo mismo, repitiéndose al guardar |
| `npm run test:cobertura` | Lo mismo + informe de cobertura (`@vitest/coverage-v8`; config en `vitest.config.mjs`, HTML en `coverage/`, fuera de git). Mide `src/lib` y `src/app/api`; el SQL no entra |
| `npm run test:e2e` | Playwright: `e2e/` (la primera vez, `npx playwright install chromium`) |

GitHub Actions las corre en cada push a `main` y en cada PR (`.github/workflows/pruebas.yml`). Si fallan, el usuario recibe un mail ("Run failed"). (Antes fallaban a veces por no poder bajar las tipografías de Google; desde 2026-12-07 están guardadas en `src/fuentes/` y eso ya no pasa.)

## Reglas

- **Nunca tocan la base real ni usan credenciales.** `integracion/apoyo/baseTemporal.js` aplica todas las migraciones de `supabase/migrations/` a un PostgreSQL en memoria (PGlite) con lo mínimo de `auth` y `storage`. Si una migración usa algo nuevo de esos esquemas, hay que agregarlo ahí.
- `comoUsuario(db, authUserId, accion)` corre una acción con los permisos de esa persona y deshace todo al terminar. Para mirar `auth.*` o tablas sin RLS dentro de esa misma acción (por ejemplo, después de llamar a una función), usar `await tx.exec("reset role")`.
- SQL fuera de `comoUsuario` que dispare algo que llame a `auth.uid()` (triggers, funciones): envolverlo en `db.transaction` con `select set_config('request.jwt.claims', '{}', true)`. Si no, `auth.uid()` falla con "invalid input syntax for type json" (el valor queda vacío tras otras transacciones). Ejemplo: `integracion/bloquearAcceso.test.js`.
- Vercel publica aunque fallen las pruebas: correr `npm test` antes de subir.
- Las E2E compilan en `.next-e2e` (`NEXT_DIST_DIR`) con una URL de Supabase inexistente.
- Si una prueba de ruta falla porque la página ahora llama a algo nuevo (por ejemplo `obtenerDivisiones`), se simula ese módulo con `vi.mock` (ver `integracion/rutasApi.test.js`).
- Datos ficticios siempre.

## Qué cubre cada archivo

- `unitarias/`: fuerza, pliegues, resistencia, encuestas, notificaciones, Cargar partido, períodos de división, dashboard por división, **cálculos del dashboard (`analisisPlantel`, con las decisiones del usuario marcadas "Decisión:"; incluye el resumen del Yo-Yo)**, rutinas (cada PDF existe), mover integrantes, menú del jugador, datos personales (`datosPersonales`).
- `integracion/`: protección de rutas (`proteccionRutas`), API internas (`rutasApi`), permisos por rol en la base (`permisosBase`), divisiones (`divisiones`), bloqueo de acceso (`bloquearAcceso`), formulario del jugador (`completarMisDatos`), foto propia (`miFoto`: carpeta propia en Storage y `cambiar_mi_foto`), **funciones que guardan datos** (`guardarDatos`: `guardar_tests_fuerza`, `guardar_partido_hacoaj`, `guardar_post_partido`, `editar_jugador`; que guarden, reemplacen y sean todo o nada).
- Para probar "todo o nada" dentro de `comoUsuario`: `savepoint` antes, y en el `catch` `rollback to savepoint` (si no, la transacción queda abortada y no se puede seguir consultando). Ejemplo en `guardarDatos.test.js`.
- Sin pruebas todavía (cobertura 0): `formaciones.js`, `torneo.js`, `sesion.js`, `usuarios.js`, las funciones de lectura de `src/lib/data/` y las de navegador (`push.js`, `exportar*.js`). Recorridos completos en navegador: solo el login.
- `e2e/acceso.spec.js`: acceso sin sesión y validación del login.
