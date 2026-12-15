# Dashboard de análisis (`/panel/analisis`)

La pantalla más grande de la app. Pantalla completa con **barra lateral propia** (logo, "Métricas", 5 secciones (4 fuera de Primera D), volver, usuario, achicar a íconos; en celular arranca achicada) y tipografía **Inter** (solo en `layout.js` de esta carpeta). No lleva la barra superior del panel.

## Estructura

- `page.js` (servidor): pide la división y los datos (`obtenerJugadoresConHistorial`; con Primera D además `obtenerResumenTorneoHacoaj`).
- `AnalisisPanel.js` (cliente): barra lateral, encabezado con selector y cambio de pestaña. `layout.js`: tipografía Inter.
- Ojo: el archivo de Composición corporal se llama `PliequesPlantel.js` (con "q", error de tipeo histórico). No renombrarlo sin actualizar los imports.

## Pestañas

| Pestaña | Archivo | Qué muestra |
|---|---|---|
| Dashboard general | `DashboardGeneral.js` | KPIs (fuerza relativa promedio con tendencia y `Sparkline`, Σ6 pliegues, peso, altura, edad), alertas (mediciones de hace más de 2 meses, mejoras y caídas), `Donut` por posición, top 5. Botón "Exportar" (Excel de 5 hojas, `src/lib/exportarAnalisisPlantel.js`) |
| Fuerza | `FuerzaPlantel.js` | KPIs, filtros (posición, pierna, año de nacimiento, buscador, rango de fechas), ficha del jugador, evolución del plantel, `Dispersion` Peso vs RM con recta de tendencia, ranking, promedios por posición, tabla ordenable |
| Composición corporal | `PliequesPlantel.js` | Lo mismo con Σ6 pliegues, peso y altura (solo el año en curso) |
| Yo-Yo | `YoyoPlantel.js` | Yo-Yo IR1 (agregada 2026-12-14). Cada jugador cuenta con su **último** test contra la referencia de su posición (`src/lib/resistencia.js`). KPIs (distancia promedio, cuántos llegan a la referencia, último testeo), filtros, ficha del jugador (evolución e historial con comentarios), evolución del promedio, estados (Muy bueno / Aceptable / Insuficiente / Sin posición / Sin test), ranking de distancia coloreado por estado, distancia por posición con la rayita del mínimo "Aceptable", tabla ordenable. Todos los años (no solo el actual). Cálculos: `resumenYoyo` y `conteoEstadosYoyo` en `src/lib/analisisPlantel.js`. El botón "Exportar" todavía no incluye el Yo-Yo |
| Promocional 2026 | `TorneoPlantel.js` | **Solo con Primera D.** Datos de `partidos_hacoaj*` + goles en contra del scraper (`src/lib/data/analisisTorneo.js`). Filtros, KPIs, minutos, goles/asistencias/amarillas, goles por tramo, combinación de gol, parejas de cambio, equipo ideal, tabla con Excel |

Piezas: `Metricas.module.css` (clases de la v1), `FiltrosPlantel.js` (`aplicarFiltros`), `Graficos.js`, `Piezas.js` (`Avatar`, `Tendencia`, `Diferencia`, `BotonChico`, `Th`, `useOrden`), `BarChart.js`, `AnalisisComun.module.css`. Cálculos puros en `src/lib/analisisPlantel.js` (promedios, series, rankings, vencidas, "del año actual").

## Datos y división

- `obtenerJugadoresConHistorial(supabase, division)` en `src/lib/data/plantel.js`: jugadores que están HOY en la división, cada uno con `fuerzaSent`, `fuerzaPecho`, `pliegues`, `pesos` y `yoyo` (del más viejo al más nuevo), solo con las mediciones hechas mientras estaba en la división.
- `regresionExtra`: en **todas** las divisiones, los que estuvieron y ya no están, con sus mediciones de cuando estaban. **Suman a la recta de tendencia de Peso vs RM pero no se dibujan** (decidido 2026-11-27 para Primera; extendido a juveniles el 2026-12-07). Por eso `obtenerJugadoresConHistorial` usa `filtroDeDivision(periodos)` sin `soloActuales`.
- Cada punto de la dispersión = **promedio** de peso y RM de los tests del jugador que cuentan (decidido).
- Selector de división en el encabezado (`SelectorDivision claro`). La barra lateral muestra la división.
- La cuenta de prueba `hacoaj` se excluye por usuario en `plantel.js` (ver `docs/divisiones.md` → División Prueba).
- Si un número del dashboard no cierra, comparar con la v1 (`tecnico/dashboard_analisis.html` y `/api/dashboard` y `/api/dashboard-torneo` en `app.py`): ya pasó una vez.
- Prueba: `tests/unitarias/dashboardDivision.test.js`.
