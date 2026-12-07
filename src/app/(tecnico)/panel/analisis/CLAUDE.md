# Dashboard de análisis (`/panel/analisis`)

La pantalla más grande de la app. Pantalla completa con **barra lateral propia** (logo, "Métricas", 4 secciones, volver, usuario, achicar a íconos; en celular arranca achicada) y tipografía **Inter** (solo en `layout.js` de esta carpeta). No lleva la barra superior del panel.

## Pestañas

| Pestaña | Archivo | Qué muestra |
|---|---|---|
| Dashboard general | `DashboardGeneral.js` | KPIs (fuerza relativa promedio con tendencia y `Sparkline`, Σ6 pliegues, peso, altura, edad), alertas (mediciones de hace más de 2 meses, mejoras y caídas), `Donut` por posición, top 5. Botón "Exportar" (Excel de 5 hojas, `src/lib/exportarAnalisisPlantel.js`) |
| Fuerza | `FuerzaPlantel.js` | KPIs, filtros (posición, pierna, año de nacimiento, buscador, rango de fechas), ficha del jugador, evolución del plantel, `Dispersion` Peso vs RM con recta de tendencia, ranking, promedios por posición, tabla ordenable |
| Composición corporal | `PliequesPlantel.js` | Lo mismo con Σ6 pliegues, peso y altura (solo el año en curso) |
| Promocional 2026 | `TorneoPlantel.js` | **Solo con Primera D.** Datos de `partidos_hacoaj*` + goles en contra del scraper (`src/lib/data/analisisTorneo.js`). Filtros, KPIs, minutos, goles/asistencias/amarillas, goles por tramo, combinación de gol, parejas de cambio, equipo ideal, tabla con Excel |

Piezas: `Metricas.module.css` (clases de la v1), `FiltrosPlantel.js` (`aplicarFiltros`), `Graficos.js`, `Piezas.js` (`Avatar`, `Tendencia`, `Diferencia`, `BotonChico`, `Th`, `useOrden`), `BarChart.js`, `AnalisisComun.module.css`. Cálculos puros en `src/lib/analisisPlantel.js` (promedios, series, rankings, vencidas, "del año actual").

## Datos y división

- `obtenerJugadoresConHistorial(supabase, division)` en `src/lib/data/plantel.js`: jugadores que están HOY en la división, cada uno con `fuerzaSent`, `fuerzaPecho`, `pliegues` y `pesos` (del más viejo al más nuevo), solo con las mediciones hechas mientras estaba en la división.
- `regresionExtra`: en Primera D, los que estuvieron y ya no están. **Suman a la recta de tendencia de Peso vs RM pero no se dibujan** (decidido 2026-11-27). En juveniles, nadie.
- Cada punto de la dispersión = **promedio** de peso y RM de los tests del jugador que cuentan (decidido).
- Selector de división en el encabezado (`SelectorDivision claro`). La barra lateral muestra la división.
- Prueba: `tests/unitarias/dashboardDivision.test.js`.
