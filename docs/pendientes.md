# Pendientes

Lista viva. Al resolver un ítem: borrarlo de acá; si implicó una decisión, registrarla en el doc del tema y en `docs/historial.md`. Los detalles con nombres de personas están en `scripts/importar/entradas/pendientes_juveniles.md` (local, fuera de git).

## Lo hace el usuario

- [ ] Probar en pantalla: entrar como un juvenil (menú sin Torneo, "Plantel 4ta AFA…", Mi fuerza, Mi resistencia), como técnico superior (`cuerpotecnico`: selector con 4 divisiones, sin Prueba) y como un técnico que tenga solo divisiones juveniles.
  - Ese técnico todavía no existe. Se crea desde Jugadores → "Agregar jugador" con rol Técnico, usuario y contraseña. **Ojo:** al crearlo activo entra solo a Primera D; después hay que sacarlo de Primera D y sumarlo a su división desde la pestaña Divisiones de su ficha.
- [ ] Probar el bloqueo de acceso con una cuenta: al intentar entrar tiene que decir "ya no tiene acceso" (no "contraseña incorrecta").
- [ ] Supabase: desactivar el registro público (ver `docs/seguridad.md`).
- [ ] Cargar la posición de los juveniles que no la tienen (sin posición no hay semáforo de resistencia).

## Preguntas para el DT de juveniles

- [ ] ¿Los juveniles deberían tener otros objetivos de fuerza relativa (hoy 1,3 pecho / 1,8 sentadilla, iguales para todos) o rangos de pliegues distintos?
- [ ] Press de pecho con 40 kg: en 25 de 30 tests la VMP supera el máximo de la tabla de RM (1,13), así que no se puede estimar el RM. Se guardaron carga y VMP. ¿Cambió el protocolo o hay otra tabla? Ojo: mientras tanto, si se carga un pecho así desde Cargar datos, `estimarRm` toma el extremo de la tabla (40 %) y guarda un RM inflado.
- [ ] Dos Yo-Yo con pasadas que no existen ("16.9" y "17.0"): se cargaron tal cual.
- [ ] ¿La distancia en metros (tabla estándar del IR1) es la que usan? Si no, se saca de las pantallas.
- [ ] La referencia de Arqueros del Excel repite 17.4 en dos niveles (se decidió: 17.4 Aceptable y Muy bueno desde 17.5).

## Para 2027

- [ ] **Cambio de temporada del torneo:** soloascenso publica año a año; al arrancar 2027 hay que ajustar las direcciones y los "2026" fijos del scraper y de la app. Lista de qué revisar en `scraper/CLAUDE.md` → "Cambio de temporada". (El usuario lo deja para cuando empiece 2027.)
- [ ] **Panel técnico con datos de años anteriores:** al empezar 2027, el cuerpo técnico quizás no quiera ver la información de 2026 mezclada (dashboard, historiales, encuestas, calendario). Decidir con el usuario cómo filtrar por temporada (por ejemplo, un selector de año o mostrar solo el año en curso por defecto). Hoy solo pliegues y peso del dashboard se limitan al año en curso.

## Mejoras ofrecidas o conocidas

- [ ] **Alertas de seguridad de dependencias** (`npm audit`, 2026-12-07): 2 en producción (`next` 16.0–16.4.4 y `sharp`) y 9 en herramientas de desarrollo. Ya estaban antes de sumar la cobertura. Actualizar con cuidado (`npm audit fix`, probar build y pruebas) con el OK del usuario.
- [ ] `npm test` en la compu del usuario (Windows) a veces corre un archivo de menos o falla uno al correr todo en paralelo; al repetirlo pasa. En GitHub no pasó. Si molesta: probar `isolate: false` o limitar los workers en `vitest.config.mjs`.
- [ ] Más pruebas: funciones chicas sin cobertura (`formaciones.js`, `torneo.js`, `sesion.js`, mensaje de "sin acceso" en `usuarios.js`) y recorridos completos en el navegador (Playwright simulando la base). Ver `tests/CLAUDE.md`.

- [ ] Dashboard: sumar el Yo-Yo al botón "Exportar" (Excel) y, si el DT lo pide, cargar Yo-Yo desde "Cargar datos" (hoy entraron solo con la importación).
- [ ] Cargar pliegues desde la app (sumatoria, peso, talla y **peso ideal**, que define Chano): hoy no hay pantalla, solo entraron con la importación de la v1. La columna `pliegues.peso_ideal` ya existe.
- [ ] Cargar partido: corregir o borrar un partido ya cargado desde la app (hoy se hace en el panel de Supabase).
- [ ] Re-vincular `partido_torneo_id` cuando el scraper trae un partido después de que el administrador lo cargó.
- [ ] ¿Algo visual propio por división (color, nombre en el encabezado)? Por ahora todas iguales; lo decide el usuario más adelante.
- [ ] Lesiones (panel) y Mi velocidad (jugador): "Próximamente", sin diseño definido.
- [ ] Analytics: faltan las columnas "Query" y "Desde" del detalle de la v1.
- [ ] Fotos en el dashboard de análisis (opcional).
