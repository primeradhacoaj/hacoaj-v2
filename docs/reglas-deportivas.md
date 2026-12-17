# Reglas deportivas: mediciones, encuestas y partidos

Reglas acordadas con el usuario y el cuerpo técnico. Cada una indica dónde está implementada.

**Fuente de verdad: el código.** No hay archivos `.csv` ni planillas que la app lea en tiempo de ejecución: las tablas que venían en archivos se copiaron dentro de módulos JS. Este documento las describe y dice dónde están. Si se cambia una regla, cambiar el código, su prueba y este documento.

| Tabla / referencia | Origen | Dónde vive hoy |
|---|---|---|
| VMP → % del RM (sentadilla y pecho) | `static/estimacion_rm.csv` de la v1 | `TABLA` en `src/lib/estimacionRm.js` |
| Objetivos de fuerza relativa | Decisión del cuerpo técnico (v1) | `TIPOS` en `src/lib/historialFuerza.js` |
| Referencias del Yo-Yo por posición | Excel de evaluaciones del DT de juveniles | `REFERENCIAS` en `src/lib/resistencia.js` |
| Rangos de la Σ6 pliegues | Decisión del cuerpo técnico (v1) | `estadoPliegues` en `src/lib/pliegues.js` |

## Reglas generales

| Regla | Implementación |
|---|---|
| Bloque de comentario: título `Comentario del entrenador` en todas las pantallas (fuerza, pliegues, resistencia; decidido 2026-12-07, antes decía "Comentario del Chano"). En la encuesta post partido: "Comentarios para el entrenador". Vacío → `No se agregó ningún comentario.` Nunca mostrar errores técnicos ahí | `src/components/CommentBox.js` (prop `titulo`) |
| Datos vacíos: mensaje claro, no romper la pantalla, no convertir vacío a número | `aNumero()` en `src/lib/fuerza.js`, `SinDatos`, `PanelVacio` |
| Un registro por persona + tipo + día; cargar otro ese día lo reemplaza | Restricciones `unique` en `fuerza_tests`, `pliegues`, `pesos`, `resistencia_tests` |
| Año de nacimiento 1900 = desconocido: vale día/mes para cumpleaños, no se calcula edad | `calcularEdad` en `src/lib/torneo.js`, ficha de Jugadores |
| Posiciones válidas: `Arquero`, `Central`, `Lateral`, `Volante`, `Delantero` ("Mediocampista" eliminada). Pierna: `Derecha` / `Izquierda` (sin Ambidiestro en el formulario del jugador; el editor del administrador todavía la ofrece y nadie la tiene) | `src/lib/datosPersonales.js`, `src/app/(tecnico)/panel/jugadores/CamposJugador.js` |
| Talla en cm; la más reciente de `pliegues` se copia a `perfiles.altura` | Trigger `private.sincronizar_altura` |

## Fuerza

- Tests: press de pecho (`tipo = 'pecho'`) y sentadilla (`tipo = 'sentadilla'`) en `fuerza_tests`.
- Métricas: VMP (velocidad media propulsiva, m/s, 2 decimales, `numeric(4,2)`), carga (kg), RM estimado y fuerza relativa = RM / peso corporal.
- RM: `estimarRm(tipo, vmp, carga)` en `src/lib/estimacionRm.js`. Busca en `TABLA` (13 filas, del 40 % al 100 % del RM, con la VMP esperada para sentadilla y para pecho), interpola entre dos filas y calcula RM = carga / porcentaje. VMP menor que la mínima de la tabla → 100 %. **VMP mayor que la máxima (sentadilla 1,28; pecho 1,13) → no hay RM** (`vmpSuperaTabla`; daría un RM inflado) y Cargar datos avisa y no deja agregar ese test (decidido 2026-12-17). Un test sin RM no sirve y confunde: el 2026-12-17 se borraron los 30 pechos juveniles del 19/10 que solo tenían VMP y carga (respaldo local en `scripts/importar/salida/`, fuera de git).
- Objetivos de fuerza relativa: **pecho 1.3, sentadilla 1.8** (rango de referencia 1.8–2.0). Están en `src/lib/historialFuerza.js` (`TIPOS[].objetivo`). **Iguales para todas las divisiones** (decidido por ahora; preguntar al DT si los juveniles deberían tener otros: ver `docs/pendientes.md`).
- Estado contra el objetivo (`estadoProgreso(ratio)` en `src/lib/fuerza.js`):
  - ratio ≥ 1: verde, "Objetivo alcanzado".
  - ratio ≥ 0.8: amarillo, "Cerca del objetivo".
  - Menos: rojo, "Todavía podés mejorar".
  - El texto y la barra tienen que coincidir con esto.
- Variación contra el test anterior: `diferencia`. Cargas de trabajo sugeridas: 60 / 75 / 80 % del RM.
- "Nuevas métricas": localStorage `fuerza_seen_pecho` / `fuerza_seen_sent`.

## Pliegues y peso

- `pliegues`: peso, 6 pliegues individuales (opcionales) y su sumatoria, talla (cm), IMC (columna calculada). `pesos`: pesajes sueltos.
- Sumatoria de 6 pliegues (`estadoPliegues` en `src/lib/pliegues.js`): **< 50 mm bueno, 50–60 regular, > 60 alto**. Igual para todas las divisiones (decidido por ahora).
- **Peso ideal:** lo define el entrenador (Chano) por persona. Se guarda en la base en `pliegues.peso_ideal`, en cada medición de pliegues (la pantalla usa el de la última). No se calcula. Hoy no hay pantalla para cargarlo: entró con la importación de la v1 (ver `docs/pendientes.md`).
- El dashboard de análisis usa pliegues y peso solo del año en curso (`delAnioActual` en `src/lib/analisisPlantel.js`).
- Medición vencida (alerta del dashboard): sentadilla o pecho sin medir hace más de 2 meses (`medicionesVencidas`, `DOS_MESES_MS` en `src/lib/analisisPlantel.js`). Mismo plazo para todas las divisiones.
- No mostrar la misma métrica dos veces en una pantalla.

## Resistencia: Yo-Yo IR1 (`src/lib/resistencia.js`)

- Tabla `resistencia_tests`: `prueba = 'yoyo'`, `resultado` (texto tal cual se anotó), `nivel`, `pasada`, `comentario`.
- Formato `"nivel.pasada"`: `"18.5"` = nivel 18, pasada 5. **No es un decimal**: usar `leerResultado`.
- Distancia (`distancia`): pasadas de 40 m.
  - Pasadas por nivel: 5→1, 9→1, 11→2, 12→3, 13→4, ≥14→8. Ejemplos: 16.8 = 1400 m; 18.7 = 2000 m.
  - Una pasada inexistente se normaliza: "16.9" = "17.1"; "17.0" = "16.8".
  - Los metros no están confirmados por el DT (ver `docs/pendientes.md`).
- Por ahora solo hicieron el Yo-Yo los juveniles; Primera todavía no. Si Primera lo hace, decidir con el usuario qué referencia usa.
- Semáforo por posición (`REFERENCIAS`, `clasificar(resultado, posicion)`), con la referencia del Excel del DT:
  - Arquero → Arqueros, Central → Marcadores centrales, Lateral → Laterales, Volante → Volantes centrales, Delantero → Centrodelanteros.
  - Arqueros: 17.4 = Aceptable, Muy bueno desde 17.5.
  - **Sin posición no hay semáforo** (`null`).
- Prueba: `tests/unitarias/resistencia.test.js`.

## Encuestas (`src/lib/encuestas.js`)

- **Wellness:** 4 escalas de 1 a 10 (`ESCALAS_WELLNESS`: `sueno`, `estres`, `fatiga`, `dolor`) y un comentario. En el panel, el color depende de si "más alto es mejor" (`ValorEscala`).
- **Post partido:**
  - Campos: fecha, llegada, carga emocional, carga física, categoría, minutos y N golpes en `post_partido_golpes` (`tipo`, `zona`, `lado` si la zona lo tiene, comentario).
  - La categoría es texto libre: hay valores históricos fuera de `CATEGORIAS`.
  - Validación: `validarGolpe`. Guardado transaccional: rpc `guardar_post_partido`.
- Escribe el propio jugador: `perfil_id` por defecto es el suyo y la RLS impide responder por otro. Lo enviado no se edita: solo el administrador corrige o borra.

## Rutinas

- PDFs en `public/rutinas/`, lista en `src/lib/rutinas.js` (`SECCIONES_RUTINAS`). Se llega desde Mi fuerza, debajo del comentario del entrenador.
- Secciones, en este orden: **Post temporada** (plan de fuerza 2026/2027, 3 días) y **Planes de entrenamiento** (los 4 de la v1). El visor abre el primer plan de la primera sección. Para sumar un plan: copiar el PDF a `public/rutinas/` y agregar una línea en su sección; la prueba `tests/unitarias/rutinas.test.js` comprueba que cada archivo exista.

## Partidos de Hacoaj ("Cargar partido", `src/lib/cargarPartido.js`)

- 11 titulares y capitán obligatorios; banco de hasta 9 (`CANTIDAD_SUPLENTES`).
- Suma de goles y de asistencias individuales ≤ goles del equipo. Un asistidor tiene que tener asistencias declaradas sin usar.
- Tarjeta: amarilla o roja, no las dos.
- Quien entra juega los minutos que quedan del partido (`minutoDeIngreso`).
- Minuto del gol opcional (vacío = desconocido = `null`).
- Ningún número (goles, asistencias, tarjetas, minutos) puede ser negativo: `cambiarEstadistica` lo lleva a 0 (corregido 2026-12-07; antes un -1 dejaba a otro jugador con más goles que el equipo).
- Formaciones: definidas solo en `src/lib/formaciones.js`.

## Torneo (datos del scraper)

- Tablas `torneo_*`, solo lectura para la app (escribe el scraper). `torneo_jugadores.perfil_id` vincula un jugador del torneo con una persona.
- En los eventos del rival se descartan los de la abreviatura `NÁU` (Hacoaj en soloascenso).
- `torneo_jugador_equipo` solo trae 2026: cada jugador del scraper tiene un único equipo.
- Detalle de un partido de Hacoaj = datos cargados por el club (`partidos_hacoaj*`) + eventos del rival del scraper (vía `partido_torneo_id`).
- Próximos partidos: `torneo_proximos`. En el calendario se ven como "Pendiente".
- Fechas raras en la fecha 1 del fixture (`01.01.26 17:04`): vienen así de la fuente.
