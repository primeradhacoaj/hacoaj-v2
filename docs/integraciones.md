# Integraciones: notificaciones, cron, Mercado Pago, scraper y PWA

## App instalable (PWA)

- `src/app/manifest.js`, `public/sw.js` (service worker), `public/offline.html`, íconos en `public/icons/`.
- **Íconos (decidido 2026-12-08): solo el escudo, sin el cuadrado azul.** `icon-192.png` e `icon-512.png` = escudo sobre fondo transparente (ícono de la app instalada, pantalla de carga sobre `background_color` y notificaciones). `apple-touch-icon.png` (180 px) = escudo sobre fondo blanco, porque iPhone pinta de negro la transparencia. Se generan desde `public/escudo.png`. Al cambiarlos: subir `VERSION` en `sw.js`; en los celulares que ya tienen la app instalada el ícono nuevo puede tardar unos días (Android) o hace falta reinstalarla (iPhone).
- El service worker **solo guarda íconos y la página sin conexión**. Nunca guarda páginas ni datos: son personales y cambian entre cuentas en el mismo celular. Si se cambia lo que guarda, subir `VERSION` en `sw.js`.
- El matcher de `src/proxy.js` deja pasar `sw.js`, `manifest.webmanifest` y `offline.html` sin sesión.

## Notificaciones push

- **Suscribirse:** el jugador desde Ajustes → Notificaciones; el técnico y el administrador desde Configuración → "Recibir avisos en este dispositivo". Lógica en `src/lib/push.js` y `src/lib/useNotificacionesPush.js`. Tabla `push_suscripciones`: cada persona ve solo las suyas, y el alta y la baja van por funciones SQL. Al cerrar sesión se da de baja el dispositivo.
- **Enviar:** `/panel/notificaciones` (técnico y administrador) y el interruptor "Notificar a los jugadores" de Cargar datos. `POST /api/push/enviar` → `src/lib/pushServidor.js` (`web-push`). Los destinatarios los entrega la función SQL `push_destinatarios` (solo cuerpo técnico, filtrada por división). Los dispositivos vencidos (404/410) se borran solos.
- **Claves VAPID** nuevas (las de la v1 estaban expuestas). La pública está en `src/lib/push.js`; la privada solo en variables de entorno. Si cambia el dominio de producción, todos tienen que volver a activar los avisos. En iPhone solo funciona con la app instalada (iOS 16.4+).
- Verificado en celulares reales por el usuario (2026-12-07): se reciben.

## Aviso diario de cumpleaños (cron)

- `vercel.json`: todos los días a las 10:30 UTC (07:30 en Argentina; en el plan gratuito puede atrasarse hasta una hora) llama a `GET /api/cron/cumples`.
- Exige `Authorization: Bearer <CRON_SECRET>`. La base entrega los datos con funciones `tareas_*` que verifican el secreto (guarda solo su sha256 en `private.secretos_tareas`) y marca el día en `private.tareas_diarias` para no repetir.
- `?simular=1` muestra a quién avisaría sin enviar.
- Para cambiar el secreto: generar uno nuevo, guardar su sha256 en `private.secretos_tareas` (nombre `cron`) y actualizar `CRON_SECRET` en Vercel y `.env.local`.
- A quién se saluda: ver "Cumpleaños" en `docs/divisiones.md`.
- Funciona en producción (confirmado por el usuario, 2026-12-07).

## Cobros con Mercado Pago (solo administrador)

- Pantalla `/panel/cobros`. Agregado de la v2: no existía en la v1. **Hoy la app no lo usa y se va a sacar próximamente** (decidido por el usuario el 2026-12-07; todavía no). Mientras tanto queda afuera de las pruebas automáticas. Al sacarlo: pantalla, rutas `/api/cobros` y `/api/webhooks/mercadopago`, `/pago/resultado`, código en `src/lib`, variables `MP_*`, entrada del menú, CSP y una migración que borre las tablas y funciones `cobros_*`.
- Tablas `cobros_conceptos`, `cobros_pedidos` (su `id` viaja como `external_reference`) y `cobros_eventos` (auditoría). Solo el administrador lee, y nadie escribe directo: se usan funciones `cobros_*`.
- `POST /api/cobros/pedidos` crea los pedidos y el link de Checkout Pro. `POST /api/webhooks/mercadopago` valida la firma `x-signature`, **no confía en el cuerpo** (consulta el pago a Mercado Pago), concilia con `cobros_conciliar` y avisa por push al administrador.
- Estados: `approved` → pagado (descuenta stock una vez; si el monto no coincide, no cambia nada); `refunded`/`charged_back` → reembolsado; `rejected`/`cancelled` → cancelado salvo que ya esté pagado. Avisos repetidos o fuera de orden no deshacen un estado más avanzado.
- Solo credenciales de **prueba**. Los pagos de prueba los procesa la aplicación del VENDEDOR de prueba, no la principal: el webhook y `MP_WEBHOOK_SECRET` tienen que ser los de esa aplicación. Al pasar a producción pasan a ser los de la aplicación principal "Primera D Hacoaj". Pasar a producción es decisión del usuario.
- Al terminar el pago, Mercado Pago vuelve a `/pago/resultado?estado=…`, una página pública que solo informa: el estado lo cambia el webhook.
- Mercado Pago no llega a `localhost`: en desarrollo se omiten `notification_url` y `auto_return`, y el webhook solo se prueba desplegado.
- Código: `src/lib/mercadoPago.js`, `src/lib/cobros.js`, `src/lib/data/cobros.js`, `src/lib/rpcConSecreto.js`.

## Scraper del torneo

Ver `scraper/LEEME.md`. En resumen: GitHub Actions (`scraper-liga.yml` ~05:07 y `scraper-sintesis.yml` ~06:13, hora de Argentina) baja soloascenso y escribe en las tablas `torneo_*` en una transacción, con un usuario de base propio (`scraper`) que solo toca el torneo. El secreto `SCRAPER_DB_URL` está cargado en GitHub y funciona (verificado 2026-12-07). **GitHub atrasa mucho estos cron:** programados ~05:07, en la práctica corren entre las 02:00 y las 14:00 (hora argentina). Para ver si corrió: `gh run list --workflow scraper-liga.yml`. Queda en GitHub Actions porque tarda demasiado para una función de Vercel.

## Tracker de visitas y Analytics

- `src/components/Tracker.js` (en el layout raíz) guarda cada visita en `page_views` con `fetch` + `keepalive` y el token de la sesión. No mide `/login`, `/` ni visitas de menos de 1 segundo.
- La base completa usuario y rol sola y la RLS exige que coincidan.
- `/panel/analytics` (solo administrador) lee las últimas 2000 visitas, sin contar las del administrador.
- Hoy el usuario casi no lo usa; se deja como está (no invertir en mejorarlo sin que lo pida).
