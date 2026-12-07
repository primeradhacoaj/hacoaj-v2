# Pruebas automáticas

| Comando | Qué corre |
|---|---|
| `npm test` | Vitest: `unitarias/` e `integracion/` |
| `npm run test:watch` | Lo mismo, repitiéndose al guardar |
| `npm run test:e2e` | Playwright: `e2e/` (la primera vez, `npx playwright install chromium`) |

GitHub Actions las corre en cada push a `main` y en cada PR (`.github/workflows/pruebas.yml`). Si fallan, el usuario recibe un mail ("Run failed"). Un error de Google Fonts en las E2E es un problema de red pasajero: se vuelve a correr.

## Reglas

- **Nunca tocan la base real ni usan credenciales.** `integracion/apoyo/baseTemporal.js` aplica todas las migraciones de `supabase/migrations/` a un PostgreSQL en memoria (PGlite) con lo mínimo de `auth` y `storage`. Si una migración usa algo nuevo de esos esquemas, hay que agregarlo ahí.
- `comoUsuario(db, authUserId, accion)` corre una acción con los permisos de esa persona y deshace todo al terminar.
- Las E2E compilan en `.next-e2e` (`NEXT_DIST_DIR`) con una URL de Supabase inexistente.
- Si una prueba de ruta falla porque la página ahora llama a algo nuevo (por ejemplo `obtenerDivisiones`), se simula ese módulo con `vi.mock` (ver `integracion/rutasApi.test.js`).
- Error conocido marcado con `test.fails` en `unitarias/cargarPartido.test.js` (goles negativos). Al corregirlo, pasarla a `test`.
- Mercado Pago queda afuera de las pruebas (decisión del usuario: la app no lo usa).
- Datos ficticios siempre.

## Qué cubre cada archivo

- `unitarias/`: fuerza, pliegues, resistencia, encuestas, notificaciones, Cargar partido, períodos de división, dashboard por división, mover integrantes, menú del jugador.
- `integracion/`: protección de rutas (`proteccionRutas`), API internas (`rutasApi`), permisos por rol en la base (`permisosBase`), divisiones (`divisiones`), bloqueo de acceso (`bloquearAcceso`).
- `e2e/acceso.spec.js`: acceso sin sesión y validación del login.
