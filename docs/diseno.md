# Diseño

## Regla principal

**La referencia es la v2 tal como está hoy.** Cada sección tiene su estilo ya resuelto: una pantalla nueva copia el de las pantallas existentes de su sección (por ejemplo, Mi resistencia copia Mi fuerza). No cambiar el diseño de lo que ya existe sin preguntar.

- Pantallas del jugador: celular primero (ancho `--width-jugador`, 480 px).
- Pantallas del técnico y del administrador: escritorio (`--width-tecnico`, 1200 px), pero usables en celular.
- Colores, radios, sombras y anchos: variables de `src/app/globals.css`. Nunca colores sueltos.

## Sistema (zona del jugador y pantallas generales)

- Encabezado azul con degradé y esquinas redondeadas, tarjetas blancas (`--radius-card` 18 px, `--shadow-card`), fondo `--bg`, azul navy institucional.
- Mediciones: semáforo verde/amarillo/rojo (`InsigniaEstado`), tarjetas de métricas (`Baldosa`) y barras de progreso.
- Nombre visible de la app: **"Hacoaj Fútbol"** (manifiesto, título de la pestaña, `Hero` del menú, `TopNav`, `HeroSeccion`, `PieVolver`, pie del menú y del panel). La tarjeta del jugador muestra su plantel real (`textoPlantel`).
- Tipografía: Plus Jakarta Sans (`--font-sans`).
- **Las tipografías están guardadas en el proyecto** (`src/fuentes/*.woff2`, variables, subconjunto latino, con su licencia OFL al lado) y se cargan con `next/font/local` en `src/app/layout.js`, `src/app/(tecnico)/layout.js` y `src/app/(tecnico)/panel/analisis/layout.js`. No usar `next/font/google`: al compilar baja las fuentes de Google y, si esa conexión falla, se cae el build (pasaba en GitHub Actions). Para sumar una tipografía: bajar el `.woff2` de `@fontsource-variable/<nombre>` (npm) a `src/fuentes/` con su licencia.
- **Dorado solo como acento puntual** (un punto, una letra, un subrayado). Nunca en fondos grandes ni en botones.
- Íconos: SVG propios (`Icono`), dentro de un recuadro dorado en el menú.
- Gráficos de fuerza: pecho azul `--blue-600`, sentadilla dorado `#c9a83e`.

## Textos

- **Todos los textos de la app van en voseo rioplatense** ("podés", "tenés", "Todavía podés mejorar"), nunca "tú/puedes" (decidido 2026-12-07).
- Todas las divisiones se ven igual (mismos colores, escudo y textos). Pendiente: el usuario puede querer algo propio por división más adelante (ver `docs/pendientes.md`).

## Tokens (`src/app/globals.css`, `:root`)

| Familia | Variables | Uso |
|---|---|---|
| Azul institucional | `--navy-950` … `--navy-50` (principal `--navy-900` #00296b) | Encabezados, botones, links |
| Dorado | `--gold-500` #c9a83e, `--gold-400`, `--gold-100` | Solo acentos puntuales |
| Superficies | `--bg` #f4f6fb, `--surface`, `--line`, `--line-2` | Fondo, tarjetas, bordes |
| Texto | `--ink-900`, `--ink-700`, `--ink-500`, `--ink-400` | Jerarquía de texto |
| Semáforo | `--success*`, `--warning*`, `--danger*` (`-soft` fondo, `-ink` texto) | Estados de métricas |
| Torneo | `--win*`, `--loss*`, `--amber*` | Resultados y tarjetas |
| Forma | `--radius-card`, `--radius-tile`, `--radius-pill`, `--shadow-card`, `--shadow-hero` | |
| Anchos | `--width-jugador` 480px, `--width-tecnico` 1200px, `--safe-*` (notch) | |

Las pantallas de mediciones usan además `--blue-*` y `--gray-*` (definidas en `PantallaDatos.module.css`), y el panel sus propias variables en `src/app/(tecnico)/layout.module.css` (`--gold`, `--green`, `--red`, `--yellow`, `--navy-mid`…). Hay algunos colores literales heredados en gráficos (por ejemplo `#ef4444`, `#c9a83e`): no agregar nuevos.

Imágenes del club en `public/`: `escudo.png`, `logo_completo.png`, `icons/` (PWA). `torneo_amateur.png` (logo del Promocional) ya no se usa: no ponerlo en pantallas generales.

## Zonas con estilo propio

- **Login (`/login`):** panel de marca (escudo, "Club Náutico Hacoaj", título **"Hacoaj Fútbol"** con "Fútbol" en dorado, píldora dorada "Todos tus datos condicionales en un solo lugar") y panel del formulario, en dos columnas en escritorio. Acá el dorado sí se usa. Sin logo del Promocional ni "Primera D" (decidido 2026-12-08).
- **Panel (`/panel/...`):** barra superior oscura con logo blanco, títulos en Playfair Display con acento **rosa**, tarjetas con íconos de colores (`IconoPanel`). DM Sans + Playfair Display y colores propios, cargados solo dentro de `src/app/(tecnico)/`.
- **Dashboard de análisis (`/panel/analisis`):** pantalla completa con barra lateral propia y tipografía Inter (solo en `panel/analisis/layout.js`).

## Diferencias que se dejaron a propósito

- El botón de exportar de Pliegues (blanco, dentro de la tarjeta) es distinto al de Fuerza (azul, centrado). Preguntar antes de unificarlos.
- Opciones sin pantalla: las marcadas `pronto: true` en `src/lib/menus.js` muestran "Próximamente" (Lesiones, Mi velocidad). Las demás (`disponible: false` sin `pronto`) muestran un aviso genérico.

## La v1 como backup

La v2 nació copiando las pantallas de la v1, que ya quedó superada. Uso: si una pantalla de la v2 muestra algo raro o un cálculo no cierra (caso real: el dashboard de análisis), comparar contra la v1: `app.py` (lógica y APIs) y `templates/` en `C:\Users\Saroka\Downloads\Primera D\`. Tabla de correspondencia:

Los templates están en `C:\Users\Saroka\Downloads\Primera D\templates\`.

| v2 | v1 |
|---|---|
| `/login` | `login.html` |
| `/menu` | `usuario/menu.html` |
| `/fuerza`, `/fuerza/ultimo`, `/fuerza/historial` | `usuario/menu_fuerza.html`, `fuerza.html`, `historial_fuerza.html` |
| `/pliegues/...` | `usuario/menu_pliegues.html`, `pliegues.html`, `historial_pliegues.html` |
| `/resistencia/...` | No existía: copia el diseño de Mi fuerza |
| `/rutinas` | `usuario/rutinas.html` |
| `/encuestas/...` | `usuario/menu_encuestas.html`, `wellness.html`, `post_partido.html` |
| `/torneo` y subpantallas | `usuario/menu_torneo.html`, `tabla_posiciones.html`, `goleadores.html`, `fixture.html`, `torneo/planteles.html`, `torneo/equipos.html`, `torneo/jugadores.html`, `estadisticas_individuales.html`, `partidos_equipo.html`, `detalle_partido.html` |
| `/panel` | `tecnico/menu_principal.html` |
| `/panel/jugadores` | `tecnico/jugadores.html` |
| `/panel/encuestas/...` | `tecnico/menu_encuestas_tecnico.html`, `wellness_tecnico.html`, `post_partido_tecnico.html` |
| `/panel/analisis` | `tecnico/dashboard_analisis.html` |
| `/panel/fuerza`, `/panel/pliegues` | `tecnico/historial_fuerza_plantel.html`, `historial_pliegues_plantel.html` |
| `/panel/posiciones`, `goleadores`, `fixture`, `partidos` | Las versiones de `tecnico/` de las del torneo |
| `/panel/calendario` | `usuario/calendario.html` (puesta dentro del marco del panel) |
| `/panel/configuracion`, `/panel/analytics`, `/panel/notificaciones` | `tecnico/configuracion.html`, `analytics.html`, `enviar_notificacion.html` |
| `/panel/cargar-datos/...`, `/panel/cargar-partido` | `tecnico/cargar_datos.html`, `cargar_fuerza.html`, `cargar_peso.html`, `cargar_partido.html` |

