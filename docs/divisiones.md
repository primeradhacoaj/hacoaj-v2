# Divisiones (planteles) y roles

Desde 2026-11-27 la app maneja varios planteles: **Primera D, 4ta AFA, 5ta AFA y 6ta AFA**, más una división interna **Prueba**. Esta es la lógica acordada con el usuario; casi todo el panel depende de ella.

## Modelo

- **Una persona = un perfil** (`perfiles`). Puede estar en varias divisiones a la vez (por ejemplo, Primera D y 4ta).
- `division_integrantes`: persona, división, `desde`, `hasta`. `hasta` vacío = está hoy. El período incluye `desde` y **no** incluye `hasta`.
- **Sacar** de una división = completar `hasta`. **Nunca se borra** una fila: Primera necesita saber quién estuvo.
- **Irse y volver** = una fila nueva.
- Los cambios de división son manuales (no hay pase automático por edad).
- **Las mediciones y encuestas son de la persona, no de la división.** Una medición "cuenta" para una división si se hizo mientras la persona estaba en ella.

## Activo / inactivo

- Para jugador, staff y técnico lo calcula la base (función `private.sincronizar_estado`, disparada por el trigger `division_integrantes_estado`): **activo = tiene alguna división abierta**.
- Técnico superior y administrador no están en la tabla: su estado es manual.
- En Jugadores → Editar, el campo "Estado" de jugador/staff/técnico sigue funcionando: Inactivo cierra todas sus divisiones y Activo sin ninguna lo suma a Primera D.
- **Estado ≠ acceso.** Inactivo solo saca a la persona del panel (según el plantel); puede seguir entrando a la app. Para que no pueda entrar más (por ejemplo, se fue a otro club): `perfiles.acceso_bloqueado`, ver `docs/seguridad.md` → "Bloquear el acceso".

## Roles

| Rol | En la tabla de divisiones | Ve | Puede |
|---|---|---|---|
| `jugador` | Sí | Sus propios datos | Contestar encuestas |
| `staff` | Sí | Nada (no tiene login) | Existe para los cumpleaños |
| `tecnico` | Sí | Quienes **están o estuvieron** en sus divisiones abiertas | Cargar, editar y borrar mediciones de quienes están **hoy** en sus divisiones |
| `tecnico_superior` | No | Todas las divisiones (menos Prueba) | Lo del técnico + mover gente entre divisiones |
| `administrador` | No | Todo, incluida Prueba | Lo del técnico superior + editar/eliminar personas, cargar partidos, Analytics, Cobros |

Wellness y post partido: el técnico ve todas las respuestas de su gente (también lo que respondieron mientras estaban en otra categoría).

Funciones de la base que resuelven esto (en `private`): `divisiones_visibles`, `perfiles_visibles`, `perfiles_editables`, `es_cuerpo_tecnico`, `ve_todas_las_divisiones`, `es_de_prueba`, `exigir_superior`. Mover gente: `division_agregar` / `division_sacar` (Prueba solo el administrador).

## Qué cuenta en cada pantalla (`src/lib/periodos.js` → `filtroDeDivision`)

- **Primera D:** cuentan todos los que estuvieron, cada registro dentro de su período.
- **Juveniles:** solo los integrantes actuales.
- **Jugadores (panel):** Activo = está hoy en la división; Inactivo = estuvo y hoy no está en ningún plantel. Quien pasó a otra división no aparece. La ficha muestra todo el historial.
- **Dashboard de análisis:** los jugadores son los que están hoy. Cada medición cuenta si se hizo estando en la división. En **todas** las divisiones, la línea de tendencia (`regresionExtra`) suma a los que estuvieron y ya no están (con sus mediciones de cuando estaban), pero no se dibujan como puntos (decidido 2026-12-07: antes las juveniles no sumaban). Es la única excepción a "juveniles = solo actuales": el resto de las pantallas de juveniles sigue mostrando solo a los integrantes de hoy. Cada punto es el **promedio** de los tests del jugador que cuentan.
- **Promocional 2026 / Torneo / Cargar partido:** solo Primera D (`soloPrimera` en el menú del panel). En el menú del jugador, la sección Torneo (`soloPromocional`) la ven solo los de Primera D y la cuenta de prueba.
- **Cargar datos:** jugadores de la división elegida. El técnico superior y el administrador ven además a los inactivos. "Nuevo jugador" (`crear_jugador_en_division`) entra a la división elegida y queda activo.
- **Agregar jugador (panel, administrador):** el formulario pide la división (por defecto, la elegida en el panel) para jugador, staff y técnico activos; `agregar_jugador` recibe `p ->> 'division'` (migración `20261207130000_agregar_jugador_division.sql`).
- **Enviar notificación:** "Todos" = los de la división elegida.
- **Cumpleaños:** cumplen solo quienes están en alguna división (no Prueba). A cada cumpleañero lo saludan quienes comparten división con él, más el técnico superior y el administrador. Su propio cumpleaños no se muestra. El calendario muestra los de todas las divisiones que la persona puede mirar.

## Selector de división (panel)

- La división elegida se guarda en la cookie `division` (`elegirDivision` en `src/app/(tecnico)/_componentes/accionesDivision.js`).
- `obtenerDivisiones()` (`src/lib/data/divisiones.js`, solo servidor, con `cache`) devuelve `{ divisiones, actual, veTodas, rol }`.
- El selector (`SelectorDivision`) aparece solo si la persona ve más de una división.

## División Prueba

Para la cuenta de prueba del club (usuario `hacoaj`, "Primera Hacoaj", datos inventados). **Se usa para mostrar la app a quien la quiere conocer** (por ejemplo, un dirigente): entra con esa cuenta y la ve como un jugador de Primera (incluido el Torneo). Por eso esa cuenta no se borra ni se bloquea. Solo el administrador ve la división Prueba. No cuenta para cumpleaños ni avisos, y en Cobros y Cargar datos no muestra a nadie. Además, el código la excluye por usuario (`usuario !== "hacoaj"`) en `plantel.js` (dashboard), `analisisTorneo.js`, `cargarDatos.js` y `partidos.js` (opciones de Cargar partido). Esas exclusiones son necesarias: no quitarlas.

## Receta: sumar una división nueva

Tabla `public.divisiones` (`slug` único, `nombre` único, `orden` para ordenar el selector; Prueba usa 99). Solo dos slugs tienen comportamiento propio en el código: `primera-d` y `prueba`. Los juveniles (`4ta-afa`, `5ta-afa`, `6ta-afa`) no aparecen en la app. Toda división que no sea Primera ni Prueba se comporta como juvenil.

**Caso A: una división juvenil más** (por ejemplo, 7ma). No hace falta tocar código de la app.
1. Migración nueva: `insert into public.divisiones (slug, nombre, orden) values ('7ma-afa', '7ma AFA', 5);` (slug en minúscula con guiones; `orden` después de la última).
2. Comportamiento automático:
   - El técnico superior y el administrador la ven en el selector.
   - Cuentan solo los integrantes actuales (`filtroDeDivision` con `soloActuales: true`).
   - Sin Torneo ni Cargar partido.
   - Cumpleaños y avisos por división compartida.
   - En el menú del jugador, la tarjeta dice "Plantel 7ma AFA" y no ve Torneo.
3. Sumar gente: desde Jugadores → pestaña Divisiones, o con `division_agregar`. Un técnico de esa división = perfil con rol `tecnico`, login, y fila abierta en esa división.
4. Si hay importación de datos: `scripts/importar/juveniles.py` tiene un mapa fijo `DIVISION = {"4": "4ta-afa", ...}` y un control que solo mira 4ta/5ta/6ta. Hay que extenderlos.

**Caso B: una división que tiene que comportarse como Primera D** (que cuente a los que estuvieron, con Torneo o Promocional). Requiere código, porque hoy "es Primera" se decide por el slug exacto:
- `src/lib/data/divisiones.js`: `SLUG_PRIMERA` → `actual.esPrimera`. De ahí dependen `filtroParaDivision` (`src/lib/data/periodosDivision.js`), `obtenerJugadoresConHistorial` (`src/lib/data/plantel.js`, `regresionExtra`), el dashboard (`panel/analisis/page.js`, pestaña Promocional) y el menú del panel (`menuTecnicoParaRol`, `soloPrimera`).
- Calendario (partidos de Hacoaj): `panel/calendario/page.js` y `src/app/api/calendario/route.js` comparan contra `SLUG_PRIMERA`.
- Menú del jugador: `DIVISIONES_PROMOCIONAL` en `src/lib/menus.js`.
- SQL con `'primera-d'` literal (migración `20261127120100_divisiones.sql`): `private.ajustar_divisiones_por_estado` (Activo sin división → Primera D), `crear_jugador_en_division` (división por defecto), `private.perfil_de_jugador_torneo` (los creados desde Cargar partido quedan con un período cerrado en Primera D). `editar_jugador` y `agregar_jugador` (cuando no se elige división) llegan a Primera D a través de `ajustar_divisiones_por_estado`.
- La forma prolija sería una columna (por ejemplo, `divisiones.cuenta_historicos boolean`) en lugar del slug. Preguntar antes.

Referencias a `'prueba'` (para cambiar algo de la división Prueba): `SLUG_PRUEBA` en `src/lib/data/divisiones.js`, `src/lib/menus.js`, `src/lib/data/calendario.js` y la migración `20261127130000_division_prueba.sql`.

Pruebas que usan slugs: `tests/integracion/divisiones.test.js`, `permisosBase.test.js`, `rutasApi.test.js` y `tests/unitarias/menuJugador.test.js`.

## Estado de los datos (2026-12-06)

Primera D 34 integrantes, 4ta 38, 5ta 26, 6ta 2 y Prueba 1. Todo lo anterior a divisiones se cargó como Primera D desde el 2024-01-01 (no se sabía la fecha real). La cuenta compartida del cuerpo técnico (`cuerpotecnico`) es técnico superior. Hoy no hay ningún técnico común.

Migraciones: `20261127120000_rol_tecnico_superior`, `20261127120100_divisiones`, `20261127130000_division_prueba`. Pruebas: `tests/integracion/divisiones.test.js`, `tests/unitarias/periodos.test.js`, `dashboardDivision.test.js`, `moverIntegrantes.test.js`, `menuJugador.test.js`.
