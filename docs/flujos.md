# Flujos de la aplicación

Recorridos paso a paso de cada tarea: quién la hace, qué pantalla usa, qué código corre y qué se guarda. Organizados por actor. Los diagramas usan Mermaid (GitHub los dibuja). Para la estructura general ver `docs/arquitectura.md`; para quién ve qué, `docs/divisiones.md`.

Actores: **Jugador**, **Cuerpo técnico** (`tecnico` y `tecnico_superior`), **Administrador** y **procesos automáticos**.

---

## 1. Comunes a todos

### 1.1 Iniciar sesión

```mermaid
sequenceDiagram
    actor U as Persona
    participant L as /login (LoginForm.js)
    participant A as Supabase Auth
    participant S as SesionProvider
    participant B as Base (RLS)
    U->>L: usuario + contraseña
    L->>A: signInWithPassword(usuario@hacoaj.test)
    alt credenciales mal
        A-->>L: error
        L-->>U: "Usuario o contraseña incorrectos"
    else acceso bloqueado
        A-->>L: user_banned
        L-->>U: "Tu usuario ya no tiene acceso a la app…"
    else ok
        A-->>S: sesión (cookies)
        S->>B: perfiles (rol, posición, foto, acceso_bloqueado)
        S->>B: division_integrantes abiertas
        S-->>L: sesion lista
        L-->>U: redirige: jugador → /menu, resto → /panel
    end
```

- Código: `src/app/login/LoginForm.js` → `iniciarSesion` (`src/lib/data/usuarios.js`) → `SesionProvider` (`src/components/SesionProvider.js`) → `rutaInicio` (`src/lib/sesion.js`).
- Cada pedido posterior pasa por `src/proxy.js`, que refresca la sesión y manda a `/login` a quien no la tiene.
- Si el perfil no existe o está bloqueado, `SesionProvider` cierra la sesión.
- En cada grupo de pantallas, `Guardia` (`(jugador)/layout.js`, `(tecnico)/layout.js`) devuelve a su inicio a quien tiene otro rol.

### 1.2 Cambiar la contraseña

1. Jugador: Menú → Ajustes → Cambiar contraseña (`/ajustes/contrasena`). Cuerpo técnico y administrador: `/panel/configuracion` → Cuenta.
2. `FormularioContrasena` → `cambiarContrasena` (`src/lib/data/usuarios.js`): primero vuelve a iniciar sesión con la contraseña actual (comprobación) y después `auth.updateUser`.
3. Mínimo 6 caracteres. Si alguien se olvida la contraseña, la restablece el administrador (flujo 4.2).

### 1.3 Activar los avisos en este dispositivo

1. Jugador: Menú → Ajustes → Notificaciones (`menu/ItemNotificaciones.js`). Panel: Configuración → "Recibir avisos en este dispositivo".
2. El navegador pide permiso → `activarPush` (`src/lib/push.js`) suscribe el dispositivo con la clave VAPID pública → rpc `registrar_suscripcion_push` guarda el dispositivo a nombre de la persona.
3. Al cerrar sesión, `olvidarDispositivoPush` → rpc `quitar_suscripcion_push` (así el próximo que use el celular no recibe avisos ajenos).

### 1.4 Cambiar o sacar la foto propia

1. Jugador: Menú → Ajustes → Mi foto (`/ajustes/foto`). Cuerpo técnico y administrador: `/panel/configuracion` → Cuenta → Foto de perfil. Las dos usan `FormularioFoto` (`src/components/`).
2. `cambiarMiFoto` (`src/lib/data/miFoto.js`): achica a 400 px (JPEG), sube a `avatares/propias/<id del perfil>/<aleatorio>.jpg` (la política de Storage solo deja subir a la carpeta propia), llama a la rpc `cambiar_mi_foto(path)` (valida que el archivo sea suyo y exista, lo deja en `perfiles.foto_path` y devuelve la anterior) y borra la anterior si era de su carpeta. "Quitar foto": `cambiar_mi_foto(null)`.
3. `recargar()` de la sesión: la foto nueva se ve enseguida en toda la app.
4. Una foto anterior subida por el administrador (fuera de `propias/`) queda guardada sin usar. El administrador sigue pudiendo cambiar la foto de cualquiera desde Jugadores → Editar.

---

## 2. Jugador

### 2.0 Completar sus datos (antes de cualquier pantalla)

```mermaid
flowchart TD
    A["Jugador inicia sesión"] --> B["SesionProvider calcula faltanDatos"]
    B --> C{"¿Le falta fecha de nacimiento, posición o pierna hábil?"}
    C -- no --> D["Ve la pantalla que pidió"]
    C -- sí --> E["CompletarDatos muestra el formulario (en cualquier ruta del jugador)"]
    E --> F["Completa lo que falta; lo ya cargado se muestra fijo"]
    F --> G{"validarDatosPersonales"}
    G -- error --> F
    G -- ok --> H["rpc completar_mis_datos: solo su perfil, solo lo vacío"]
    H --> I["recargar() la sesión"]
    I --> D
```

- Código: `src/app/(jugador)/_componentes/CompletarDatos.js` (montado en `(jugador)/layout.js`), `src/lib/datosPersonales.js`, `src/lib/data/datosPersonales.js`, migración `20261208120000_completar_mis_datos.sql`.
- Opciones: posición Arquero/Central/Lateral/Volante/Delantero; pierna Derecha/Izquierda (sin Ambidiestro); fecha entre 1950 y hace 8 años. El año 1900 (desconocido) cuenta como faltante.
- Después de enviarlo no se edita desde la app del jugador: lo corrige el administrador (flujo 4.2).

### 2.1 Ver sus mediciones (fuerza, pliegues, resistencia)

```mermaid
flowchart LR
    M["/menu"] --> F["/fuerza"]
    M --> P["/pliegues"]
    M --> R["/resistencia"]
    F --> FU["/fuerza/ultimo"]
    F --> FH["/fuerza/historial"]
    P --> PU["/pliegues/ultimo"]
    P --> PH["/pliegues/historial"]
    R --> RU["/resistencia/ultimo"]
    R --> RH["/resistencia/historial"]
    FU --> RUT["/rutinas"]
```

1. La pantalla (componente cliente, por ejemplo `MiFuerza`) pide los datos al cargar: `obtenerMiFuerza` / `obtenerMiPliegue` / `obtenerMiResistencia` (`src/lib/data/`).
2. La RLS solo devuelve las filas del propio jugador.
3. La pantalla calcula estados con `src/lib/fuerza.js`, `pliegues.js` y `resistencia.js` (semáforo, diferencia con el test anterior, objetivos). Reglas: `docs/reglas-deportivas.md`.
4. Historial: tabla o gráficos (alternador) y "Exportar" a Excel (`src/lib/exportar*.js`, carga SheetJS en ese momento).
5. Sin datos → mensaje claro (`SinDatos`), nunca un error técnico.

### 2.2 Responder una encuesta

```mermaid
flowchart TD
    A["/encuestas"] --> W["/encuestas/wellness"]
    A --> PP["/encuestas/post-partido"]
    W --> V1{"¿4 escalas completas?"}
    V1 -- no --> E1["Aviso de error"]
    V1 -- sí --> G1["insert en wellness"]
    PP --> V2{"validarGolpe por cada golpe"}
    V2 -- error --> E2["Aviso de error"]
    V2 -- ok --> G2["rpc guardar_post_partido: encuesta + golpes en una transacción"]
    G1 --> OK["Tarjeta de éxito"]
    G2 --> OK
```

- Código: `src/lib/encuestas.js` (opciones y validación), `src/lib/data/encuestas.js` (`guardarWellness`, `guardarPostPartido`).
- `perfil_id` lo completa la base con el jugador logueado; la RLS impide responder por otro. Lo enviado no se puede editar.
- El cuerpo técnico lo ve en el flujo 3.4.

### 2.3 Ver el torneo (solo Primera D y la cuenta de prueba)

1. El menú muestra la sección Torneo solo si `juegaPromocional(sesion.divisiones)` (`src/lib/menus.js`). Si un juvenil escribe la dirección, `torneo/layout.js` lo manda a `/menu`.
2. Posiciones, goleadores y fixture salen de `torneo_*` (scraper, flujo 5.2). Partidos y "Mis estadísticas" salen de `partidos_hacoaj*` (cargados en el flujo 4.4) más los eventos del rival del scraper.

---

## 3. Cuerpo técnico

### 3.1 Elegir la división

```mermaid
sequenceDiagram
    actor T as Técnico
    participant P as Barra del panel (SelectorDivision)
    participant SF as elegirDivision (Server Function)
    participant D as obtenerDivisiones()
    T->>P: elige "4ta AFA"
    P->>SF: elegirDivision("4ta-afa")
    SF->>SF: guarda cookie "division"
    SF->>SF: refresh()
    SF->>D: la página se vuelve a armar
    D-->>P: divisiones visibles + actual
```

- El selector solo aparece si la persona ve más de una división. Si la cookie apunta a una división que no puede ver, se usa la primera visible.
- Todas las páginas del panel filtran con `filtroParaDivision(supabase, actual)`. Reglas: `docs/divisiones.md`.

### 3.2 Cargar datos de fuerza (sentadilla o pecho)

```mermaid
sequenceDiagram
    actor T as Técnico
    participant C as /panel/cargar-datos/sentadilla (CargarFuerza.js)
    participant L as estimarRm (src/lib)
    participant B as Base
    participant API as /api/push/enviar
    T->>C: fecha de la sesión + busca jugador
    C->>B: último peso y último comentario
    T->>C: confirma peso, anota VMP y carga
    C->>L: estimarRm(tipo, vmp, carga) + fuerzaRelativa
    C-->>T: suma el registro a la lista (editable)
    T->>C: Guardar todo
    C->>B: rpc guardar_tests_fuerza (tests + pesajes nuevos, una transacción)
    B-->>C: ok / error
    opt "Notificar a los jugadores" tildado
        C->>API: título, mensaje, destinatarios
        API-->>C: cantidad de dispositivos avisados
    end
```

- Jugadores que aparecen: los de la división elegida (`obtenerJugadoresParaCargar`); el técnico superior y el administrador ven también a los inactivos.
- "Nuevo jugador" desde el buscador: rpc `crear_jugador_en_division` (sin login, en la división elegida).
- Mismo jugador, tipo y día → el test se reemplaza. Pesos: `/panel/cargar-datos/pesos`, mismo esquema sin RM.
- Pliegues no se cargan desde la app (pendiente).

### 3.3 Ver historiales y el dashboard

- `/panel/fuerza`, `/panel/pliegues`, `/panel/resistencia`: página de servidor → `obtenerHistorial…Plantel(supabase, filtro)` → `TablaHistorialPlantel` (buscador, fechas, orden, Excel).
- `/panel/analisis`: `obtenerJugadoresConHistorial(supabase, division)` → 4 pestañas. Ver `src/app/(tecnico)/panel/analisis/CLAUDE.md`.
- `/panel/jugadores`: lista de la división, ficha completa al tocar una tarjeta.

### 3.4 Leer encuestas del plantel

1. `/panel/encuestas/wellness` o `/post-partido` → `obtenerWellnessPlantel` / `obtenerPostPartidoPlantel` con el filtro de la división.
2. `VisorEncuesta`: filtros (jugador, fechas, nuevo/visto), resumen, tabla y Excel.
3. "Visto" se guarda en este navegador (`useVistas`), no en la base.

### 3.5 Enviar una notificación

```mermaid
flowchart TD
    A["/panel/notificaciones"] --> B["Plantilla o texto propio + pantalla de destino"]
    B --> C{"¿A quién?"}
    C -- Todos --> D["suscriptos de la división elegida"]
    C -- Elegir --> E["jugadores tildados"]
    D --> F["POST /api/push/enviar"]
    E --> F
    F --> G{"¿sesión y datos válidos?"}
    G -- no --> X["401 / 400 con mensaje"]
    G -- sí --> H["rpc push_destinatarios: solo personas que puede ver"]
    H --> I["web-push a cada dispositivo"]
    I --> J["rpc push_quitar_vencidas para los 404/410"]
    J --> K["Resultado: enviados / fallidos"]
```

- Código: `src/lib/notificaciones.js` (validación, `DESTINOS`), `src/app/api/push/enviar/route.js`, `src/lib/pushServidor.js`.

### 3.6 Mover a alguien de división (técnico superior y administrador)

1. `/panel/jugadores` → ficha → pestaña **Divisiones** (`DivisionesJugador.js`).
2. **Agregar** a una división con fecha "desde" → rpc `division_agregar`. **Sacar** con fecha "hasta" → rpc `division_sacar` (cierra el período, no borra).
3. Un trigger recalcula Activo/Inactivo (activo = alguna división abierta).
4. Prueba solo la maneja el administrador.

---

## 4. Administrador

### 4.1 Agregar una persona

```mermaid
flowchart TD
    A["Jugadores → Agregar jugador"] --> B["Nombre, rol, posición, pierna, nacimiento, estado"]
    B --> C{"Rol jugador / staff / técnico y Activo?"}
    C -- sí --> D["Elegir división (por defecto la del panel)"]
    C -- no --> E["Sin división"]
    D --> F{"¿Usuario y contraseña?"}
    E --> F
    F -- "técnico/superior/admin sin login" --> X["Error: necesita usuario y contraseña"]
    F -- ok --> G["rpc agregar_jugador"]
    G --> H["crea perfil (+ cuenta en auth si hay login)"]
    H --> I["entra a la división elegida desde hoy"]
    I --> J["sube la foto si se eligió"]
```

- Nombre repetido (sin importar tildes ni mayúsculas) → error "Ya existe…". Usuario: 3 a 30 caracteres, en minúscula.

### 4.2 Editar una persona, restablecer la contraseña o bloquear el acceso

1. Ficha → pestaña **Editar** (`EditarJugador.js`). Se mandan solo los campos que cambiaron → rpc `editar_jugador`.
2. Contraseña nueva → se guarda con bcrypt y se cierran sus sesiones.
3. **"Puede entrar a la app: No"** → rpc `cambiar_acceso` → `acceso_bloqueado = true` → el trigger banea la cuenta en Auth, cierra sesiones y borra sus dispositivos. No se borra ningún dato. "Sí" lo revierte.
4. Nadie puede cambiarse a sí mismo el rol o el estado, ni quitarse el acceso.

### 4.3 Eliminar una persona

1. Ficha → "Eliminar jugador" → la ventana cuenta qué datos se pierden (`contarDatosDeJugador`) y recomienda pasarlo a Inactivo o bloquearle el acceso.
2. rpc `eliminar_jugador` borra perfil, mediciones, encuestas y cuenta. No se puede si figura en partidos de Hacoaj.

### 4.4 Cargar un partido (Primera D)

```mermaid
flowchart LR
    P1["Paso 1: fecha, rival, condición, resultado, estadísticas"] --> P2["Paso 2: formación, 11 titulares, banco, capitán"]
    P2 --> P3["Paso 3: minutos, goles, asistencias, tarjetas, cambios"]
    P3 --> V{"Reglas de cargarPartido.js"}
    V -- error --> P3
    V -- ok --> G["rpc guardar_partido_hacoaj (una transacción)"]
    G --> L["vincula con el partido del scraper si ya existe ese día"]
```

- Reglas: `docs/reglas-deportivas.md` → Partidos de Hacoaj. Una fecha ya cargada da error.
- Jugadores del scraper sin perfil (id `t:<id>`): la base les crea el perfil al guardar (`private.perfil_de_jugador_torneo`).

### 4.5 Ver Analytics

- `/panel/analytics` → `obtenerVisitas` (últimas 2000 de `page_views`, sin las del administrador). Las visitas las graba `Tracker.js` en cada cambio de pantalla.
- Filtros: período (Todos, Hoy, 7 y 30 días) y buscador de usuario (texto parcial, sin importar tildes ni mayúsculas; tocar un nombre en "Usuarios más activos" lo completa). Resumen, rankings y detalle se recalculan con ambos. El detalle muestra las 300 visitas más recientes del filtro.

---

## 5. Procesos automáticos

### 5.1 Aviso diario de cumpleaños

```mermaid
sequenceDiagram
    participant V as Cron de Vercel (10:30 UTC)
    participant R as GET /api/cron/cumples
    participant B as Base (funciones tareas_*)
    participant W as Servicios push
    V->>R: Authorization: Bearer CRON_SECRET
    R->>R: compara el secreto (401 si no coincide)
    R->>B: rpc tareas_cumples_pendientes(secreto)
    alt el día ya se avisó
        B-->>R: ya_hecho
    else hay cumpleañeros
        B-->>R: cumpleañeros + dispositivos que los saludan
        R->>W: un aviso por cumpleañero
        R->>B: rpc tareas_quitar_vencidas (dispositivos 404/410)
        R->>B: rpc tareas_marcar_hecha("cumples")
    end
```

- Quiénes cumplen y a quién se avisa: `docs/divisiones.md` → Cumpleaños. `?simular=1` muestra a quién avisaría sin enviar.

### 5.2 Scraper del torneo

```mermaid
flowchart TD
    A["GitHub Actions (cron diario, se atrasa horas)"] --> B["baja scraper_estado de Supabase"]
    B --> C["scraper.py / actualizar_soloascenso.py: solo lo nuevo de soloascenso"]
    C --> D{"¿terminó bien y trae al menos 90% de los partidos que ya hay?"}
    D -- no --> X["no escribe nada"]
    D -- sí --> E["sincronizar.py: una transacción sobre torneo_*"]
    E --> F["guarda el nuevo estado"]
```

- Dos workflows: `scraper-liga.yml` (posiciones, goleadores, próximos) y `scraper-sintesis.yml` (partidos y su detalle). Usuario de base `scraper`, solo con permisos sobre el torneo. Detalle: `scraper/LEEME.md`.

### 5.3 Publicar un cambio

```mermaid
flowchart TD
    A["Cambio en la compu"] --> B["npm test + npm run lint"]
    B --> C{"¿Hay migración nueva?"}
    C -- sí --> D["npx supabase db push --linked --dry-run"]
    D --> E["OK del usuario → db push --yes (base real)"]
    C -- no --> F["commit + push a main (con OK del usuario)"]
    E --> F
    F --> G["GitHub Actions: pruebas.yml (Vitest + Playwright)"]
    F --> H["Vercel: build y publicación automática"]
```

- La migración va **antes** del push: Vercel publica enseguida y no espera a las pruebas.
- Detalle: `docs/arquitectura.md` → Despliegue y `supabase/CLAUDE.md`.
