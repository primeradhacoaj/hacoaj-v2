# Panel técnico y de administración (`/panel/...`)

Pensado para escritorio, usable en celular. Usa **DM Sans + Playfair Display**, con colores propios (`--gold`, `--green`, `--red`, `--yellow`, acento rosa) cargados solo acá (`layout.js`, `layout.module.css`). Ver `docs/diseno.md`. **Casi todo depende de la división elegida:** leer `docs/divisiones.md` antes de tocar datos.

## Marco común

- `layout.js`: `Guardia` para `tecnico`, `tecnico_superior` y `administrador`. Lee `obtenerDivisiones()` y arma la barra.
- `_componentes/BarraPanel.js`: la barra superior según la dirección (título, "Volver…", versión compacta). El dashboard de análisis no la usa. Muestra `SelectorDivision` si la persona ve más de una división.
- `_componentes/accionesDivision.js`: `elegirDivision` (cookie `division` + `refresh()`).
- Otras piezas: `PantallaPanel` (título + volver + columna de 1200 px), `TablaPanel`, `TablaHistorialPlantel` (historiales tipo planilla: buscador, fechas, orden, Excel), `VacioPanel`, `FuentePanel`, `PiePanel`, `EtiquetaSeccion`. Íconos: `IconoPanel`.
- Menú y accesos rápidos: `src/lib/menus.js` (`menuTecnicoParaRol(rol, { esPrimera })`, `soloAdmin`, `soloPrimera`, `TODOS_LOS_ACCESOS`). Los accesos se guardan por navegador (`useAccesosRapidos`, clave `hacoaj_accesos_tecnico`).
- Una pantalla solo para administrador lleva además su propia `<Guardia roles={["administrador"]}>` (Analytics, Cobros).

## Pantallas

| Dirección | Quién | Notas |
|---|---|---|
| `/panel` | Todos | `PanelTecnico.js` (menú, accesos rápidos) |
| `/panel/jugadores` | Todos; editar/agregar/eliminar solo admin; mover de división superior y admin | Ficha con pestañas Información / Fuerza / Pliegues / Pesos / Divisiones / Editar. Agregar pide la división. Editar incluye "Puede entrar a la app" (bloquear acceso, `cambiar_acceso`). `src/lib/data/plantel.js`, `gestionJugadores.js`, `moverIntegrantes.js` |
| `/panel/analisis` | Todos | Tiene su propio `CLAUDE.md` |
| `/panel/fuerza`, `/panel/pliegues`, `/panel/resistencia` | Todos | Historiales del plantel con `TablaHistorialPlantel` |
| `/panel/encuestas/...` | Todos | `panel/encuestas/_componentes/` (`VisorEncuesta`, `ValorEscala`, `MarcoEncuesta`). "Visto" se guarda por navegador (`useVistas`) |
| `/panel/cargar-datos/...` | Todos | Sentadilla, pecho y pesos. Cálculo de RM automático, guardado en una transacción (`guardar_tests_fuerza`), "Nuevo jugador" entra a la división elegida. No incluye pliegues ni peso ideal (pendiente: `docs/pendientes.md`). Encabezado `panel/cargar-datos/_componentes/CabeceraCarga.js` |
| `/panel/cargar-partido` | Solo admin (`Guardia` propia); en el menú solo con Primera elegida | 3 pasos. Lógica en `src/lib/cargarPartido.js`; guarda con `guardar_partido_hacoaj`. Los jugadores del scraper sin perfil van con id `t:<id>` y se crean al guardar |
| `/panel/posiciones`, `goleadores`, `fixture`, `partidos` | Todos; en el menú solo con Primera elegida | Mismas funciones de datos que el torneo del jugador |
| `/panel/calendario` | Todos | Cumpleaños, partidos, testeos y eventos propios (`eventos_calendario`). API `/api/calendario` (cambia de mes sin recargar) |
| `/panel/notificaciones` | Todos | Ver `docs/integraciones.md` |
| `/panel/configuracion` | Todos | Accesos rápidos, avisos en este dispositivo, cambiar contraseña |
| `/panel/analytics` | Solo admin | Visitas (`page_views`) |
| `/panel/cobros` | Solo admin | Mercado Pago, hoy sin uso |
| Lesiones | — | Próximamente (`pronto: true`), sin diseño |

## Reglas

- Las páginas de servidor piden la división con `obtenerDivisiones()` y filtran con `filtroParaDivision(supabase, actual)`; no inventar otro filtro.
- "Solo Primera" (`soloPrimera` en `src/lib/menus.js`) solo oculta la opción del menú: las páginas no verifican la división elegida. Los datos del torneo no son secretos, así que es a propósito.
- Pantallas solo de administrador: además de `soloAdmin` en el menú, llevan `<Guardia roles={["administrador"]}>` en su `page.js` (hoy: `analytics`, `cargar-partido`, `cobros`). Lo que de verdad protege es la RLS y las funciones SQL.
- Para una pantalla nueva del panel, seguir el estilo de las existentes y agregarla a `src/lib/menus.js` (y a `TODOS_LOS_ACCESOS` si corresponde).
