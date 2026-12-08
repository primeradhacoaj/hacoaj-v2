# Código: estructura, convenciones e índice de módulos

Referencia para modificar el código. Leer junto con `docs/arquitectura.md` (flujo de datos y autorización).

## Stack y restricciones (decididas; no cambiar sin preguntar)

- **JavaScript** (sin TypeScript). Alias de importación `@/` → `src/` (`jsconfig.json`).
- **Next.js 16** App Router + React 19. Sus APIs cambiaron respecto de versiones anteriores: leer `node_modules/next/dist/docs/` antes de usar una API de Next (ver `AGENTS.md`). Casos ya usados: `cookies()` es async; `src/proxy.js` reemplaza a `middleware`; `refresh()` de `next/cache` tras una Server Function; `cache()` de React para no repetir lecturas en un mismo pedido.
- **CSS Modules** (`X.module.css` junto a `X.js`) + variables globales en `src/app/globals.css` (`var(--…)`, nunca colores literales nuevos). Sin Tailwind. Para unir clases: `cx()` (`src/lib/cx.js`).
- Dependencias de desarrollo relevantes: `vitest` + `@vitest/coverage-v8` (cobertura), `@electric-sql/pglite` (base temporal de pruebas), `@playwright/test`.
- Dependencias de runtime: `@supabase/ssr`, `@supabase/supabase-js`, `web-push`, `xlsx` (SheetJS desde `cdn.sheetjs.com`, importado dinámicamente solo al exportar). Agregar dependencias = preguntar.
- **Identificadores, archivos, comentarios y textos en español** (`obtenerJugadoresPanel`, `TarjetaJugador`, `esPrimera`). Columnas SQL en `snake_case` español; en JS se pasan a camelCase dentro de `src/lib/data/`.
- Sin estado global aparte de `SesionProvider`. Las preferencias por navegador van en localStorage con hooks basados en `useSyncExternalStore` (`useVistas`, `useAccesosRapidos`). Seguir ese patrón, que evita diferencias entre servidor y cliente.

## Estructura

```
src/app/(jugador)/       rutas del jugador (/menu, /fuerza, /pliegues, /resistencia, /rutinas, /encuestas, /torneo, /ajustes). CLAUDE.md propio
src/app/(tecnico)/       rutas del panel (/panel/...). CLAUDE.md propio
src/app/api/             Route Handlers (tabla en docs/arquitectura.md)
src/app/login/           login
src/app/pago/resultado/  retorno público de Mercado Pago
src/app/layout.js        layout raíz: fuente, SesionProvider, Tracker, RegistrarServiceWorker, metadatos PWA
src/app/page.js          raíz → redirect("/login")
src/app/manifest.js      manifiesto PWA
src/components/          componentes compartidos entre secciones
src/lib/                 lógica pura y hooks (sin acceso a la base)
src/lib/data/            ÚNICA capa que consulta Supabase
src/lib/supabase/        fábricas de cliente: client.js (navegador), server.js (RSC/handlers/Server Functions), proxy.js (updateSession)
src/proxy.js             proxy de Next (sesión + redirect a /login)
public/                  estáticos: icons/, rutinas/ (PDF), sw.js, offline.html, torneo_amateur.png
supabase/migrations/     esquema, RLS y funciones. CLAUDE.md propio
tests/                   Vitest + Playwright. CLAUDE.md propio
scripts/importar/        importadores Python de datos reales. CLAUDE.md propio
scraper/                 scraper Python del torneo. CLAUDE.md propio
```

Convenciones de rutas:
- `(grupo)` no aparece en la URL.
- `_carpeta` no es una ruta: guarda piezas privadas de la sección.
- `[param]` es un segmento dinámico (por ejemplo, `partidos/[fecha]`).
- Cada ruta tiene un `page.js` (normalmente Server Component, que exporta `metadata`) y un componente cliente con la interfaz (`"use client"`).

## Capas y reglas de dependencia

| Capa | Dónde | Puede importar | Regla |
|---|---|---|---|
| UI | `src/app/**`, `src/components/` | `src/lib/**` | No llama a Supabase directo. Excepciones: `SesionProvider` y `Tracker`. |
| Datos | `src/lib/data/*.js` | `src/lib/*`, `src/lib/supabase/*` | Recibe el cliente de Supabase como primer parámetro. Excepción: los módulos viejos del jugador (`fuerza.js`, `pliegues.js`, `encuestas.js`, `usuarios.js`) crean el cliente del navegador adentro. Devuelve objetos listos para la interfaz. Si falla, lanza un `Error` con mensaje legible. |
| Lógica | `src/lib/*.js` | otros `src/lib/*.js` | Funciones puras que se prueban sin base. Toda regla de negocio que no sea trivial va acá, con su prueba en `tests/unitarias/`. |
| Base | `supabase/migrations/` | — | Autorización (RLS) y escrituras transaccionales (funciones SQL). |

Restricción servidor/cliente:
- Un módulo que use `cookies()` o `next/headers` (por ejemplo, `src/lib/data/divisiones.js`) no se puede importar desde un archivo `"use client"`. Lo que se comparte va en un módulo aparte (por ejemplo, `periodosDivision.js`).
- `pushServidor.js`, `mercadoPago.js` y `rpcConSecreto.js` son solo de servidor, porque usan secretos.

## Índice de `src/lib/`

| Módulo | Contenido |
|---|---|
| `fuerza.js` | Formato, estado de progreso contra el objetivo, diferencia con el test anterior, "nuevas métricas" (localStorage) |
| `estimacionRm.js` | `estimarRm(tipo, vmp, carga)` y `fuerzaRelativa` (tabla VMP→%RM) |
| `historialFuerza.js` | Colores y zonas del gráfico de fuerza relativa |
| `pliegues.js` | Estado de la Σ6 pliegues, texto de diferencia de peso, colores |
| `resistencia.js` | Yo-Yo IR1: `leerResultado`, `distancia`, `REFERENCIAS`, `clasificar(resultado, posicion)`, `zonasEnMetros` |
| `encuestas.js` | Opciones, zonas del cuerpo y validaciones de wellness y post partido |
| `cargarPartido.js` | Estado y reglas de "Cargar partido" (cambios, minutos, goles, asistencias, totales) |
| `formaciones.js` | `FORMACIONES` (13 esquemas), `ubicarEnCancha`, `ubicarPorLineas`, `agruparFormacion` |
| `torneo.js` | Nombres, edades, fechas, resultados, `eventosDeSintesis` |
| `analisisPlantel.js` | Agregados del dashboard: promedios, series, rankings, mediciones vencidas, "año actual" |
| `periodos.js` | Períodos de división: `enPeriodo`, `actualesDe`, `filtroDeDivision` |
| `menus.js` | Menús como datos: `MENU_JUGADOR`, `menuJugadorPara`, `menuTecnicoParaRol`, `TODOS_LOS_ACCESOS` |
| `sesion.js` | `rutaInicio(rol)`, `etiquetaRol`, `iniciales` |
| `datosPersonales.js` | Formulario "Completá tus datos": `POSICIONES`, `PIERNAS`, `datosFaltantes`, `validarDatosPersonales` |
| `notificaciones.js` | Validación y destinos permitidos de un push |
| `push.js` / `useNotificacionesPush.js` | Suscripción push en el navegador |
| `pushServidor.js` | Envío con `web-push` (servidor) |
| `cobros.js`, `mercadoPago.js` | Mercado Pago (se va a sacar) |
| `rpcConSecreto.js` | Llamar funciones SQL con `CRON_SECRET` (servidor) |
| `exportar*.js` | Exportaciones a Excel |
| `rutinas.js` | Lista de PDFs de rutinas |
| `useAviso.js`, `useVistas.js`, `useAccesosRapidos.js`, `azar.js`, `cx.js` | Utilidades |

## Índice de `src/lib/data/`

| Módulo | Funciones | Tablas / RPC |
|---|---|---|
| `usuarios.js` | `iniciarSesion`, `cambiarContrasena`, `emailDeUsuario` | Auth |
| `datosPersonales.js` | `completarMisDatos` | rpc `completar_mis_datos` |
| `fuerza.js`, `pliegues.js`, `resistencia.js` | Datos propios del jugador; además `obtenerHistorialResistenciaPlantel` | `fuerza_tests`, `pliegues`, `pesos`, `resistencia_tests` |
| `encuestas.js` | `guardarWellness`, `guardarPostPartido` | `wellness`, rpc `guardar_post_partido` |
| `plantel.js` | `obtenerJugadoresPanel`, historiales del plantel, `obtenerJugadoresConHistorial` (dashboard) | `perfiles`, mediciones, `division_integrantes` |
| `encuestasPlantel.js` | Wellness y post partido del plantel | `wellness`, `post_partido*` |
| `cargarDatos.js` | Jugadores para cargar, último peso y comentario, `crearJugador`, `guardarTestsFuerza`, `guardarPesos` | rpc `crear_jugador_en_division`, `guardar_tests_fuerza` |
| `gestionJugadores.js` | Alta, edición y baja de personas; bloquear/habilitar acceso (`cambiarAcceso`); fotos | rpc `agregar_jugador`, `editar_jugador`, `eliminar_jugador`, `cambiar_acceso`; Storage |
| `divisiones.js` (servidor) | `obtenerDivisiones()` | `divisiones`, cookie `division` |
| `periodosDivision.js` | `obtenerPeriodos`, `filtroParaDivision` | `division_integrantes` |
| `moverIntegrantes.js` | `agregarADivision`, `sacarDeDivision` | rpc `division_agregar`, `division_sacar` |
| `partidos.js` | Partidos de Hacoaj, detalle, estadísticas del jugador, opciones y guardado de "Cargar partido" | `partidos_hacoaj*`, rpc `guardar_partido_hacoaj` |
| `torneo.js`, `torneoDb.js` | Posiciones, goleadores, fixture; equipos, planteles, síntesis, rankings | `torneo_*`, rpc `torneo_plantel`, `torneo_stats_equipo`, `torneo_rankings` |
| `analisisTorneo.js` | Pestaña Promocional del dashboard | `partidos_hacoaj*`, `torneo_goles` |
| `calendario.js`, `eventosCalendario.js` | Eventos del mes; alta y baja de eventos propios | varias, `eventos_calendario` |
| `notificaciones.js` | Resumen de suscriptos y envío (llama a `/api/push/enviar`) | rpc `push_resumen_jugadores` |
| `analytics.js` | `obtenerVisitas` | `page_views` |
| `cobros.js` | Cobros (se va a sacar) | `cobros_*` |
| `leerTodo.js` | Paginación de a 1000 filas | — |

## Componentes compartidos (`src/components/`)

Antes de crear un componente, buscar acá y en los `_componentes/` de la sección.

| Uso | Componentes |
|---|---|
| Marco y protección | `Guardia` (roles), `SesionProvider`/`useSesion`, `Tracker`, `RegistrarServiceWorker` |
| Pantallas de mediciones del jugador | `PantallaDatos`, `TopNav`, `TarjetaJugador`, `HeroSeccion`, `SubmenuMedicion`, `SubmenuSeccion`, `Alternador`, `TituloBloque`, `Baldosa`/`RejillaBaldosas`, `InsigniaEstado`, `FechaTest`, `CommentBox`, `Glosario`, `SinDatos`, `TarjetaRecurso` |
| Menú del jugador | `Hero`, `PerfilChip`, `PerfilSesion`, `SectionLabel`, `MenuItem`, `ActionCard` |
| Torneo | `PantallaTorneo`, `TablaTorneo`, `PanelVacio`, `FuenteDatos`, `PieVolver` |
| Panel | `PantallaPanel`, `EtiquetaSeccion`, `BarraSuperior`, `IconoPanel` |
| Genéricos | `Icono`, `Aviso` (+`useAviso`), `Button`, `Card`, `Badge`, `TextField`, `EmptyState`, `FormularioContrasena` |

## Comandos

| Comando | Efecto |
|---|---|
| `npm run dev` | Servidor local en `http://localhost:3000` (necesita `.env.local`) |
| `npm test` | Vitest (unitarias e integración con PGlite) |
| `npm run test:cobertura` | Lo mismo + informe de cobertura (`coverage/index.html`) |
| `npm run test:e2e` | Playwright |
| `npm run lint` | ESLint |
| `npm run build` | Build de producción |
| `npx supabase db push --linked --dry-run` | Migraciones pendientes en la base real (aplicar solo con el OK del usuario) |
| `npx supabase db query --linked --read-only "…"` | Consulta de solo lectura a la base real |

Entorno: Windows, con PowerShell y Git Bash. Node está en `C:\Program Files\nodejs`.
