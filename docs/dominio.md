# Dominio: reglas de mediciones, encuestas y partidos

Reglas acordadas con el usuario. Cada una indica dónde está implementada. Si se cambia una regla, cambiar el código, su prueba y este documento.

## Reglas generales

| Regla | Implementación |
|---|---|
| Bloque de comentario del entrenador: título `Comentario del Chano` (fuerza, pliegues) o `Comentario del entrenador` (resistencia). Vacío → `No se agregó ningún comentario.` Nunca mostrar errores técnicos ahí | `src/components/CommentBox.js` (prop `titulo`) |
| Datos vacíos: mensaje claro, no romper la pantalla, no convertir vacío a número | `aNumero()` en `src/lib/fuerza.js`, `SinDatos`, `PanelVacio` |
| Un registro por persona + tipo + día; cargar otro ese día lo reemplaza | Restricciones `unique` en `fuerza_tests`, `pliegues`, `pesos`, `resistencia_tests` |
| Año de nacimiento 1900 = desconocido: vale día/mes para cumpleaños, no se calcula edad | `calcularEdad` en `src/lib/torneo.js`, ficha de Jugadores |
| Posiciones válidas: `Arquero`, `Central`, `Lateral`, `Volante`, `Delantero` ("Mediocampista" eliminada). Pierna: `Derecha` / `Izquierda` | `src/app/(tecnico)/panel/jugadores/CamposJugador.js` |
| Talla en cm; la más reciente de `pliegues` se copia a `perfiles.altura` | Trigger `private.sincronizar_altura` |

## Fuerza

- Tests: press de pecho (`tipo = 'pecho'`) y sentadilla (`tipo = 'sentadilla'`) en `fuerza_tests`.
- Métricas: VMP (velocidad media propulsiva, m/s, 2 decimales, `numeric(4,2)`), carga (kg), RM estimado y fuerza relativa = RM / peso corporal.
- RM: `estimarRm(vmp, carga)` en `src/lib/estimacionRm.js` (tabla VMP → %RM). Si la VMP queda fuera de la tabla, no hay RM. El máximo de la tabla es VMP 1,13.
- Objetivos de fuerza relativa: **pecho 1.3, sentadilla 1.8** (rango de referencia 1.8–2.0). Están en `src/lib/historialFuerza.js` (`TIPOS[].objetivo`).
- Estado contra el objetivo (`estadoProgreso(ratio)` en `src/lib/fuerza.js`):
  - ratio ≥ 1: verde, "Objetivo alcanzado".
  - ratio ≥ 0.8: amarillo, "Cerca del objetivo".
  - Menos: rojo.
  - El texto y la barra tienen que coincidir con esto.
- Variación contra el test anterior: `diferencia`. Cargas de trabajo sugeridas: 60 / 75 / 80 % del RM.
- "Nuevas métricas": localStorage `fuerza_seen_pecho` / `fuerza_seen_sent`.

## Pliegues y peso

- `pliegues`: peso, 6 pliegues individuales (opcionales) y su sumatoria, talla (cm), IMC (columna calculada). `pesos`: pesajes sueltos.
- Sumatoria de 6 pliegues (`estadoPliegues` en `src/lib/pliegues.js`): **< 50 mm bueno, 50–60 regular, > 60 alto**.
- El dashboard de análisis usa pliegues y peso solo del año en curso (`delAnioActual` en `src/lib/analisisPlantel.js`).
- No mostrar la misma métrica dos veces en una pantalla.

## Resistencia: Yo-Yo IR1 (`src/lib/resistencia.js`)

- Tabla `resistencia_tests`: `prueba = 'yoyo'`, `resultado` (texto tal cual se anotó), `nivel`, `pasada`, `comentario`.
- Formato `"nivel.pasada"`: `"18.5"` = nivel 18, pasada 5. **No es un decimal**: usar `leerResultado`.
- Distancia (`distancia`): pasadas de 40 m.
  - Pasadas por nivel: 5→1, 9→1, 11→2, 12→3, 13→4, ≥14→8. Ejemplos: 16.8 = 1400 m; 18.7 = 2000 m.
  - Una pasada inexistente se normaliza: "16.9" = "17.1"; "17.0" = "16.8".
  - Los metros no están confirmados por el DT (ver `docs/pendientes.md`).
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

- PDFs en `public/rutinas/`, lista en `src/lib/rutinas.js`. Se llega desde Mi fuerza, debajo del comentario del entrenador.

## Partidos de Hacoaj ("Cargar partido", `src/lib/cargarPartido.js`)

- 11 titulares y capitán obligatorios; banco de hasta 9 (`CANTIDAD_SUPLENTES`).
- Suma de goles y de asistencias individuales ≤ goles del equipo. Un asistidor tiene que tener asistencias declaradas sin usar.
- Tarjeta: amarilla o roja, no las dos.
- Quien entra juega los minutos que quedan del partido (`minutoDeIngreso`).
- Minuto del gol opcional (vacío = desconocido = `null`).
- **Error conocido:** `cambiarEstadistica` acepta goles negativos. Tiene una prueba `test.fails` en `tests/unitarias/cargarPartido.test.js`; al corregirlo, pasarla a `test`.
- Formaciones: definidas solo en `src/lib/formaciones.js`.

## Torneo (datos del scraper)

- Tablas `torneo_*`, solo lectura para la app (escribe el scraper). `torneo_jugadores.perfil_id` vincula un jugador del torneo con una persona.
- En los eventos del rival se descartan los de la abreviatura `NÁU` (Hacoaj en soloascenso).
- `torneo_jugador_equipo` solo trae 2026: cada jugador del scraper tiene un único equipo.
- Detalle de un partido de Hacoaj = datos cargados por el club (`partidos_hacoaj*`) + eventos del rival del scraper (vía `partido_torneo_id`).
- Próximos partidos: `torneo_proximos`. En el calendario se ven como "Pendiente".
- Fechas raras en la fecha 1 del fixture (`01.01.26 17:04`): vienen así de la fuente.
