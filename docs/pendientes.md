# Pendientes

Lista viva. Al resolver un ítem: borrarlo de acá; si implicó una decisión, registrarla en el doc del tema y en `docs/historial.md`. Los detalles con nombres de personas están en `scripts/importar/entradas/pendientes_juveniles.md` (local, fuera de git).

## Lo hace el usuario

- [ ] Probar en pantalla: entrar como un juvenil (menú sin Torneo, "Plantel 4ta AFA…", Mi fuerza, Mi resistencia), como técnico superior (`cuerpotecnico`: selector con 4 divisiones, sin Prueba) y como un técnico que tenga solo divisiones juveniles.
  - Ese técnico todavía no existe. Se crea desde Jugadores → "Agregar jugador" con rol Técnico, usuario y contraseña. **Ojo:** al crearlo activo entra solo a Primera D; después hay que sacarlo de Primera D y sumarlo a su división desde la pestaña Divisiones de su ficha.
- [ ] Supabase: desactivar el registro público (ver `docs/seguridad.md`).
- [ ] GitHub: cargar el secreto `SCRAPER_DB_URL` (ver `scraper/LEEME.md`).
- [ ] Avisar a los juveniles que cambien su contraseña inicial desde Ajustes.
- [ ] Cargar la posición de los juveniles que no la tienen (sin posición no hay semáforo de resistencia).

## Preguntas para el DT de juveniles

- [ ] Press de pecho con 40 kg: en 25 de 30 tests la VMP supera el máximo de la tabla de RM (1,13), así que no se puede estimar el RM. Se guardaron carga y VMP. ¿Cambió el protocolo o hay otra tabla?
- [ ] Dos Yo-Yo con pasadas que no existen ("16.9" y "17.0"): se cargaron tal cual.
- [ ] ¿La distancia en metros (tabla estándar del IR1) es la que usan? Si no, se saca de las pantallas.
- [ ] La referencia de Arqueros del Excel repite 17.4 en dos niveles (se decidió: 17.4 Aceptable y Muy bueno desde 17.5).

## Mejoras ofrecidas o conocidas

- [ ] "Agregar jugador" (panel Jugadores) no pide división: si queda Activo, entra a Primera D.
- [ ] Cargar partido: corregir o borrar un partido ya cargado desde la app (hoy se hace en el panel de Supabase).
- [ ] Cargar partido: hoy se pueden escribir goles negativos; falta impedirlo (error conocido, `test.fails`).
- [ ] Re-vincular `partido_torneo_id` cuando el scraper trae un partido después de que el administrador lo cargó.
- [ ] Lesiones (panel) y Mi velocidad (jugador): "Próximamente", sin diseño definido.
- [ ] Analytics: faltan las columnas "Query" y "Desde" del detalle de la v1.
- [ ] Fotos en el dashboard de análisis (opcional).
- [ ] Probar las notificaciones push en un celular real.
- [ ] Sacar Mercado Pago de la app (decidido, todavía no: el usuario avisa cuándo). Ver `docs/integraciones.md`.
- [ ] Limpiar las excepciones viejas por `usuario = 'hacoaj'` (ya las cubre la división Prueba).
- [ ] Borrar la página temporal `/componentes` (`src/app/componentes/`) cuando ya no haga falta.
