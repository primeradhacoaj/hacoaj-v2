# Historial del proyecto

Qué se hizo y cuándo, con las decisiones que explican por qué las cosas son como son. **Es referencia, no reglas:** lo que vale hoy está en los otros docs y en los `CLAUDE.md`. El detalle completo de cada cambio está en `git log`.

## Contexto

La v1 (Flask + Google Sheets + PythonAnywhere) funcionaba en producción. La v2 la reescribe con Next.js + Supabase + Vercel para mejorar de verdad la app del club. Al principio también tenía que cumplir lo que pedía una materia de programación web; desde 2026-12-07 eso ya no importa y las decisiones se toman solo pensando en la app.

## 1. Pantallas con datos de prueba (hasta 2026-10-03)

Se portaron una por una, de la más simple a la más compleja, copiando los templates de la v1. En orden: diseño base y componentes, login, menú por rol, Fuerza (último + historial con gráficos SVG y Excel), Pliegues, Rutinas, Encuestas, Torneo (posiciones, goleadores, fixture con síntesis, planteles, equipos, jugadores, mis estadísticas, partidos con alineaciones), y en el panel: Torneo, Jugadores, Encuestas, Dashboard de análisis (4 pestañas), historiales del plantel, Calendario, Configuración y Analytics.

Decisiones de esa etapa que siguen vigentes:
- Las piezas repetidas de la v1 se volvieron componentes compartidos (ver `docs/codigo.md`).
- Errores de la v1 corregidos: link a un PDF inexistente en Rutinas, tarjeta roja nunca detectada en Equipos, filtro de pierna hábil que no filtraba, Hacoaj siempre visitante en el generador de fixture de prueba, la tabla de posiciones que volvía a otra pantalla.
- Mejoras de accesibilidad con el mismo aspecto (opciones elegibles con teclado, Escape cierra hojas).
- Configuración de accesos rápidos: por navegador (localStorage), como en la v1.

## 2. Supabase (2026-10-03 a 10-05)

- Primero una "rebanada" con `perfiles` + `fuerza_tests` para probar el patrón completo (Auth real + RLS); después el resto: pliegues, pesos, encuestas, partidos de Hacoaj, calendario, analytics, torneo, fotos.
- **Importación de los datos reales** (2026-10-04, `scripts/importar/importar.py`): 48 perfiles, 39 cuentas con las mismas contraseñas de la v1 (insertadas con bcrypt, porque la API de Auth rechazaba una de 4 caracteres), 16 partidos, tests, encuestas y el torneo completo. Las decisiones de limpieza de datos están en `scripts/importar/CLAUDE.md`.
- Panel y torneo conectados a la base, tracker de visitas, Cargar partido, Cargar datos, alta/edición/baja de jugadores (con funciones SQL, sin clave de administrador en Vercel), cambiar contraseña, PWA, notificaciones push, aviso diario de cumpleaños (cron de Vercel en lugar de GitHub Actions), scraper escribiendo en Supabase.
- Revisión de seguridad previa al lanzamiento (2026-10-05): ver `docs/seguridad.md`.

## 3. Extras (2026-11)

- **Cobros con Mercado Pago** (2026-11-10): ver `docs/integraciones.md`. Hoy no se usa.
- **Igualar a la v1** (2026-11-13): el usuario pidió que varias pantallas del panel quedaran idénticas (Dashboard con barra lateral, encuestas, Cargar datos, pestañas Fuerza y Composición del dashboard).
- **Pruebas automáticas** (2026-11-23): Vitest + PGlite + Playwright + GitHub Actions.

## 4. Divisiones y juveniles (2026-11-27 a 12-06)

El DT de juveniles mandó evaluaciones, y la app pasó de un plantel a varios. Lógica completa en `docs/divisiones.md`.
- Etapa 1, base: tabla de períodos, rol técnico superior, permisos por división. La cuenta compartida del cuerpo técnico pasó a técnico superior.
- Etapa 2, selector de división y filtros en todo el panel. División Prueba para la cuenta de prueba.
- Etapa 3, Dashboard por división (los inactivos dejan de dibujarse como puntos, pero siguen sumando a la tendencia).
- Etapa 4, mover integrantes desde Jugadores (pestaña Divisiones).
- **Importación de juveniles** (2026-11-28, `scripts/importar/juveniles.py`): 37 personas nuevas, 17 que ya estaban, 59 tests de fuerza, 46 pesajes y 31 Yo-Yo. Después se crearon 41 cuentas (más una el 2026-12-06 al corregir un renglón confundido del Excel). Reglas en `scripts/importar/CLAUDE.md`.
- **Resistencia** (2026-12-06): pantallas del Yo-Yo para el jugador (Mi resistencia) y para el panel. Reglas en `docs/reglas-deportivas.md`.
- **Torneo solo para Primera D** en el menú del jugador (2026-12-06).

## 5. Reorganización de la documentación (2026-12-07)

El `CLAUDE.md` único (más de 300 líneas, con historia mezclada con reglas) se dividió en un `CLAUDE.md` general con un mapa, `docs/` por tema y un `CLAUDE.md` por carpeta. Motivo: que otro Claude u otra computadora puedan seguir el proyecto sin depender de la memoria local ni de chats anteriores.
- Mismo día: el usuario decidió que la v2 es la versión original (la v1 queda como backup para diagnosticar errores), que la materia ya no condiciona decisiones, que toda la documentación se escribe para que la lea una IA, que Mercado Pago se va a sacar más adelante y que por ahora no se arma un respaldo de la base.
- **Bloquear el acceso** (2026-12-07): interruptor "Puede entrar a la app" en Jugadores → Editar, independiente de Activo/Inactivo, para quien deja el club (no se borra nada). Ver `docs/seguridad.md`.
- **Reglas para juveniles** (2026-12-07): mismos objetivos de fuerza, rangos de pliegues y plazo de 2 meses que Primera (pendiente confirmar con el DT). El título "Comentario del Chano" pasó a "Comentario del entrenador" en todas las pantallas. Textos en voseo ("Aún puedes mejorar" → "Todavía podés mejorar").
- **Dirección nueva** (2026-12-08): producción pasa a `hacoaj-futbol.vercel.app` (gratis, subdominio de Vercel); `hacoaj-v2.vercel.app` redirige. Nadie tenía la app instalada todavía.
- **Hacoaj Fútbol y sin cobros** (2026-12-08): la app pasa a llamarse "Hacoaj Fútbol" (ya no es solo de Primera D): login sin logo del Promocional ni "Primera D", con la frase "Todos tus datos condicionales en un solo lugar"; los textos fijos "Primera D" de las pantallas del jugador y del panel pasan a "Hacoaj Fútbol". Se sacaron los cobros con Mercado Pago (pantalla, API, retorno de pago y tablas/funciones `cobros_*`, migración `20261208130000_sacar_cobros.sql`).
- **Íconos de la app** (2026-12-08): el ícono de la app instalada y la pantalla de carga muestran solo el escudo (se sacó el cuadrado azul).
- **Formulario "Completá tus datos"** (2026-12-08): a cualquier jugador al que le falte fecha de nacimiento, posición o pierna hábil se le pide completarlo antes de usar la app (solo lo vacío; pierna sin Ambidiestro). Al crearlo faltaban 42 fechas, 13 posiciones y 13 piernas.
- **Tipografías guardadas en el proyecto** (2026-12-07): `next/font/google` → `next/font/local` con archivos en `src/fuentes/`. Se ven idénticas (medido); el build ya no depende de Google (la prueba de navegador de GitHub fallaba por eso).
- **Más pruebas automáticas** (2026-12-07, corrección del profesor): cálculos del dashboard (20), funciones que guardan datos (13) e informe de cobertura (`npm run test:cobertura`, ~30 % de `src/lib` + `src/app/api` al empezar). La función que arma los puntos de Peso vs RM pasó a `src/lib/analisisPlantel.js` (`puntosPesoRm`) para poder probarla.
- **Temporada 2027** (2026-12-07): anotado que soloascenso cambia año a año y que el scraper se ajusta al arrancar 2027.
- **Recta de tendencia en juveniles** (2026-12-07): ahora suma a los que estuvieron en la división, igual que en Primera D.
- **Documentación de flujos** (2026-12-07): `docs/flujos.md`, recorridos por actor con diagramas Mermaid (pedido de corrección del profesor).
- **Limpieza de pendientes** (2026-12-07): "Agregar jugador" ahora pide la división; Cargar partido no acepta números negativos; se borró la página de muestra `/componentes`. La cuenta `hacoaj` se mantiene: es la que se usa para mostrarle la app a otros.
- **Guía para jugadores juveniles** (2026-12-14): PDF hecho a partir de un HTML impreso con Chrome (por ahora fuera del repo, en `docs/guia-jugadores/` de la Mac). Instalar la app, usuario (inicial + apellido; si se repite, nombre completo + apellido) y contraseña inicial (DNI sin puntos), datos personales, cambio de contraseña, notificaciones y secciones. Ejemplos con nombres y DNI inventados.
- **Rutinas: sección Post temporada** (2026-12-14): nuevo plan "PLAN FUERZA POST TEMPORADA" (PF Daniel Cajarabilla) en su propia sección, arriba de los planes de la v1. `src/lib/rutinas.js` pasó a agrupar por secciones; prueba nueva `tests/unitarias/rutinas.test.js`.
- **Dashboard: pestaña Yo-Yo** (2026-12-14): nueva sección en Análisis Plantel con el Yo-Yo IR1 del plantel (último test de cada jugador contra la referencia de su posición, mismo esquema que Composición corporal). `obtenerJugadoresConHistorial` ahora trae `yoyo` por jugador, filtrado por división como el resto.
- **Analytics: buscador de usuario** (2026-12-16): el detalle mostraba solo las 300 visitas más recientes, así que un usuario con visitas más viejas aparecía en el ranking pero no en la tabla. Se sumó un buscador de usuario en Filtros, y tocar un nombre del ranking filtra por esa persona.
- **Foto propia** (2026-12-16): cada persona con login puede cambiar o sacar su foto (jugador: Ajustes → Mi foto; panel: Configuración → Cuenta). Migración `20261216120000_mi_foto.sql` (carpeta `propias/<perfil>/` en `avatares` y función `cambiar_mi_foto`). Antes solo el administrador.
- **Tests de pecho sin RM** (2026-12-17): se borraron de la base los 30 pechos juveniles del 19/10 que solo tenían VMP y carga (respaldo local fuera de git). `estimarRm` ya no inventa un RM con VMP por encima de la tabla y Cargar datos avisa y no deja agregar ese test.
