# Importadores de datos reales

Scripts de Python que cargaron los datos reales en Supabase. **Acá hay datos personales:** los archivos con nombres, DNI o contraseñas están en `.gitignore` y nunca se suben. Este documento no tiene nombres; los casos puntuales están en los archivos locales.

## Archivos

| Archivo | En git | Qué es |
|---|---|---|
| `importar.py` | Sí | Importación inicial desde la v1 (Sheets + SQLite del scraper + JSON). **Ya no se vuelve a correr:** borra y recarga, y pisaría lo cargado en la v2. |
| `verificar.py` | Sí | Verificó la importación inicial (contraseñas, cantidades, goles por partido). |
| `subir_fotos.py` | Sí | Subió las fotos de la v1 al bucket `avatares` con nombre aleatorio. Ojo: `supabase storage cp` es experimental (`--experimental`) y hay que correrlo desde la carpeta de las fotos con ruta relativa (confunde `C:` con una URL). |
| `juveniles.py` | Sí | Importó "Evaluaciones BVT juveniles.xlsx". Solo agrega, y se frena si ya hay gente en 4ta/5ta/6ta. |
| `accesos_juveniles.py` | **No** | Creó las cuentas de los juveniles (documenta cómo se armaron las contraseñas iniciales). |
| `equivalencias.json` | **No** | Alias de nombres → persona, personas externas y equivalencias con el torneo. Si se pierde, hay que rehacerlo con las reglas de abajo. |
| `juveniles_decisiones.json` | **No** | Excepciones por persona de la importación de juveniles. |
| `entradas/` | **No** | Archivos de entrada y notas locales (`pendientes_juveniles.md`, con los nombres de los pendientes del DT). |
| `salida/` | **No** | SQL generado. Puede tener hashes: borrarlos después de usarlos. |

## Cómo funcionan

- Generan **un archivo SQL** que se ejecuta con `npx supabase db query --linked -f <archivo>` en **una sola transacción**.
- `--modo simulacro` (por defecto) termina con ROLLBACK: valida todas las restricciones sin guardar. `--modo real --confirmo` hace COMMIT. Siempre primero el simulacro, y el real solo con el OK del usuario.
- Las cuentas se insertan en `auth.users`/`auth.identities` con hash bcrypt calculado localmente: nunca hay contraseñas en texto plano en un archivo. La API de Auth no se usa porque rechaza contraseñas de menos de 6 caracteres.
- Los ids son deterministas (uuid5), así se puede repetir el simulacro.

Uso:

```
python scripts/importar/juveniles.py "<ruta>\Evaluaciones BVT juveniles.xlsx"                       # simulacro
python scripts/importar/juveniles.py "<ruta>\Evaluaciones BVT juveniles.xlsx" --modo real --confirmo
python scripts/importar/importar.py --solo-generar                                                  # solo arma el SQL
```

Dependencias: `pip install -r scripts/importar/requirements.txt`. Para una importación nueva (por ejemplo, otro Excel del DT), conviene copiar el patrón de `juveniles.py` (simulacro/real, una transacción, no duplicar personas, frenar si ya corrió) en un script nuevo.

## Reglas de limpieza de la importación inicial (v1 → v2)

- Los nombres de la hoja "Partidos-jugador" son nombres completos y se resuelven a la persona por nombre y apellido con `equivalencias.json` (incluye errores de tipeo de soloascenso).
- Personas que jugaron partidos pero no estaban en Usuarios: se crearon como jugadores inactivos y sin login.
- Minutos de gol negativos (`-1…-9`) eran el orden del gol: se cargaron como minuto desconocido (null).
- Se migraron las **mismas contraseñas** de la v1 (decisión del usuario).
- Normalizaciones: Local/Visitante, Derecha/Izquierda, posiciones capitalizadas, `-` → null, fuerza relativa `0.0` sin RM → null, espacios sobrantes en usuario y rol, fechas `d/m/aaaa`, personas sin estado → activas.
- La categoría del post partido y el tipo de golpe son texto libre (hay valores fuera de la lista).
- No se migraron `Accesos`, `PushSuscripciones` ni eventos propios del calendario (no había).

## Reglas de la importación de juveniles (2026-11-28)

- Un test cuenta solo si tiene VMP o Estadio (la carga venía precargada).
- Se crea a una persona nueva solo si tiene algún test, peso o talla. Quien ya existía no se duplica.
- Cada persona queda en **todas** las divisiones en que figura en el Excel, desde el 2026-01-01.
- Fecha de tests, Yo-Yo y pesajes: 2026-10-19. La talla pasa a `perfiles.altura`.
- El DNI se usa solo para reconocer a la misma persona entre hojas y **no se guarda**.
- Si alguien tiene peso o talla distintos entre hojas, no se carga ninguno.
- Pecho: se guardaron carga y VMP sin RM ni fuerza relativa (pendiente del DT).
- Usuario de login: primera letra del nombre + primer apellido, en minúscula y sin tildes. Si se repite, lo elige el usuario a mano.
- Correcciones puntuales posteriores (por ejemplo, un renglón confundido por el DT) se hicieron con SQL a mano y están anotadas en `entradas/pendientes_juveniles.md`.
