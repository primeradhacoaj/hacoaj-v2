# Pantallas del jugador

Mobile-first (480 px). Diseño: ver `docs/diseno.md`. Reglas de cada medición: `docs/reglas-deportivas.md`.

## Qué hay

| Dirección | Qué es | Datos |
|---|---|---|
| `/menu` | Menú principal | `src/lib/menus.js` → `menuJugadorPara(sesion.divisiones)` |
| `/fuerza`, `/fuerza/ultimo`, `/fuerza/historial` | Mi fuerza | `src/lib/data/fuerza.js`, `src/lib/fuerza.js` |
| `/pliegues`, `/pliegues/ultimo`, `/pliegues/historial` | Pliegues y peso (no hay pantalla "Pesos" aparte) | `src/lib/data/pliegues.js`, `src/lib/pliegues.js` |
| `/resistencia`, `/resistencia/ultimo`, `/resistencia/historial` | Yo-Yo IR1, copia el diseño de Mi fuerza y reutiliza sus piezas | `src/lib/data/resistencia.js`, `src/lib/resistencia.js` |
| `/rutinas` | PDFs de planes por sección: Post temporada y Planes de entrenamiento (se llega desde Mi fuerza) | `src/lib/rutinas.js`, `public/rutinas/` |
| `/encuestas/wellness`, `/encuestas/post-partido` | Formularios (kit en `encuestas/_componentes/Formulario.js`) | `src/lib/data/encuestas.js`, `src/lib/encuestas.js` |
| `/torneo/...` | Promocional 2026: posiciones, goleadores, fixture, planteles, equipos, jugadores, mis estadísticas, partidos | `src/lib/data/torneo.js`, `torneoDb.js`, `partidos.js` |
| `/ajustes/contrasena` | Cambiar contraseña (Ajustes del menú) | `FormularioContrasena` |
| `/ajustes/foto` | Mi foto: cambiar o sacar la foto de perfil (Ajustes del menú) | `FormularioFoto`, `src/lib/data/miFoto.js` |
| Ajustes → Notificaciones | No es una página: interruptor dentro del menú (`menu/ItemNotificaciones.js`) | `src/lib/push.js`, `useNotificacionesPush` |

## Reglas de esta sección

- **Formulario obligatorio "Completá tus datos":** `layout.js` envuelve todo en `_componentes/CompletarDatos.js`. Si al jugador le falta fecha de nacimiento, posición o pierna hábil (`sesion.faltanDatos`), ve el formulario en cualquier dirección hasta completarlo. Solo completa lo vacío (lo cargado por el administrador o el DT no se pisa). Flujo: `docs/flujos.md` → 2.0. `FormularioDatos` (exportado) se puede mostrar sin sesión real para revisarlo.

- `layout.js` protege todo con `Guardia` (solo jugadores). La sesión sale de `useSesion()`: nombre, foto, posición, pierna hábil y `divisiones` (las abiertas).
- **Torneo solo para Primera D:** el menú oculta la sección (`soloPromocional`) y `torneo/layout.js` manda al menú a quien entra escribiendo la dirección. La cuenta de prueba sí lo ve.
- La tarjeta del menú dice el plantel real (`textoPlantel`).
- Pantallas de mediciones: usar `PantallaDatos`, `TarjetaJugador`, `HeroSeccion`, `SubmenuMedicion`, `Alternador`, `TituloBloque`, `Baldosa`, `InsigniaEstado`, `CommentBox`, `Glosario`. No copiar CSS: los historiales de resistencia importan los estilos y `GraficoLinea` de `fuerza/historial/`.
- Pantallas del torneo: `PantallaTorneo`, `TablaTorneo`, `PieVolver`, y en `torneo/_componentes/` `HojaJugador`, `Pildoras`, `InsigniaResultado`.
- "Nuevas métricas" de fuerza: claves de localStorage `fuerza_seen_pecho` / `fuerza_seen_sent`.
- Opciones sin pantalla: "Mi velocidad" queda en Próximamente (`pronto: true`).
