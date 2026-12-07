# Scraper del torneo

Todo lo de esta carpeta está explicado en `LEEME.md`:

@LEEME.md

Además:
- Las tablas que escribe (`torneo_*`, `scraper_estado`) y sus permisos están en `supabase/migrations/20261004232532_scraper.sql`.
- Salvaguardas: no escribe si trae menos del 90 % de los partidos que ya hay, nunca borra equipos, jugadores ni partidos, y no toca `perfil_id`.
- Pendiente del usuario: cargar el secreto `SCRAPER_DB_URL` en GitHub.
