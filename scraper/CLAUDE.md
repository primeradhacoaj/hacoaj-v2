# Scraper del torneo

Todo lo de esta carpeta está explicado en `LEEME.md`:

@LEEME.md

Además:
- Las tablas que escribe (`torneo_*`, `scraper_estado`) y sus permisos están en `supabase/migrations/20261004232532_scraper.sql`.
- Salvaguardas: no escribe si trae menos del 90 % de los partidos que ya hay, nunca borra equipos, jugadores ni partidos, y no toca `perfil_id`.
- El secreto `SCRAPER_DB_URL` ya está cargado en GitHub (verificado 2026-12-07). Los cron se atrasan varias horas: ver `gh run list --workflow scraper-liga.yml`.

## Cambio de temporada (pendiente para 2027)

soloascenso publica la información **año a año**: cuando arranque el torneo 2027 la lógica del scraper debería ser la misma, pero seguramente cambien las direcciones de las páginas (decidido por el usuario: se resuelve al empezar 2027, no antes). Qué revisar entonces:

- **Direcciones fijas de la temporada:** `URL_POSICIONES`, `URL_GOLEADORES` y `URL_FIXTURE` en `actualizar_soloascenso.py` (hoy `…/promocional-amateur/4`), y las que arma `scraper.py` a partir de `BASE`.
- **Año 2026 escrito en el código del scraper:** `scraper.py` compara fechas contra `"2026"` (formaciones probables, partidos de la temporada actual) y usa `"2026"` como temporada por defecto de `jugador_equipo`. `sincronizar.py` ya deduce la temporada del fixture (`temporada_de`).
- **Correcciones manuales** al final del paso 6 de `scraper.py`: son de 2026; ver si siguen haciendo falta.
- **La app también dice 2026 en varios lugares** (títulos "Promocional 2026", píldoras de temporadas, pestaña del dashboard, `PantallaTorneo`, etc.). Para encontrarlos: buscar `2026` en `src/`. Decidir con el usuario si pasan a calcularse solos.
- Después del cambio, correr el scraper a mano (`python scraper/ejecutar.py liga`) y comparar contra la web antes de dejarlo automático.

