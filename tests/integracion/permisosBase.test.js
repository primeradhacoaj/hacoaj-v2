import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { comoUsuario, crearBaseTemporal } from "./apoyo/baseTemporal";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const AUTH = { jugador: uuid(1), otroJugador: uuid(2), tecnico: uuid(3), admin: uuid(4) };
const PERFIL = { jugador: uuid(11), otroJugador: uuid(12), tecnico: uuid(13), admin: uuid(14), sinLogin: uuid(15) };
const SECRETO_TAREAS = "secreto-solo-para-pruebas";

const SIN_PERMISO = /permission denied|row-level security/;

let db;

async function cargarDatos() {
  await db.exec(`
    insert into auth.users (id, email) values
      ('${AUTH.jugador}', 'jugador@hacoaj.test'),
      ('${AUTH.otroJugador}', 'otro@hacoaj.test'),
      ('${AUTH.tecnico}', 'tecnico@hacoaj.test'),
      ('${AUTH.admin}', 'admin@hacoaj.test');

    insert into public.perfiles (id, auth_user_id, usuario, nombre, rol, fecha_nacimiento) values
      ('${PERFIL.jugador}', '${AUTH.jugador}', 'jugador', 'Jugador Uno', 'jugador', '2000-01-15'),
      ('${PERFIL.otroJugador}', '${AUTH.otroJugador}', 'otro', 'Jugador Dos', 'jugador', '2001-02-20'),
      ('${PERFIL.tecnico}', '${AUTH.tecnico}', 'tecnico', 'Técnico Prueba', 'tecnico', null),
      ('${PERFIL.admin}', '${AUTH.admin}', 'admin', 'Admin Prueba', 'administrador', null),
      ('${PERFIL.sinLogin}', null, null, 'Persona Sin Login', 'jugador', null);

    -- Todos los de prueba (menos el administrador) están en Primera D.
    insert into public.division_integrantes (perfil_id, division_id, desde)
    select p.id, d.id, '2024-01-01'
    from public.perfiles p cross join public.divisiones d
    where d.slug = 'primera-d' and p.rol <> 'administrador';

    insert into public.fuerza_tests (perfil_id, tipo, fecha_test, rm_estimado) values
      ('${PERFIL.jugador}', 'pecho', '2026-01-01', 90),
      ('${PERFIL.otroJugador}', 'pecho', '2026-01-01', 100);
    insert into public.pliegues (perfil_id, fecha, sumatoria_6) values
      ('${PERFIL.jugador}', '2026-01-01', 45),
      ('${PERFIL.otroJugador}', '2026-01-01', 55);
    insert into public.pesos (perfil_id, fecha, peso) values
      ('${PERFIL.jugador}', '2026-01-01', 75),
      ('${PERFIL.otroJugador}', '2026-01-01', 80);
    insert into public.wellness (perfil_id, sueno, estres, fatiga, dolor) values
      ('${PERFIL.jugador}', 7, 3, 4, 2),
      ('${PERFIL.otroJugador}', 5, 5, 5, 5);
    insert into public.push_suscripciones (perfil_id, endpoint, p256dh, auth) values
      ('${PERFIL.jugador}', 'https://push.test/uno', 'clave', 'auth'),
      ('${PERFIL.otroJugador}', 'https://push.test/dos', 'clave', 'auth');
    insert into public.eventos_calendario (fecha, titulo) values ('2026-03-01', 'Reunión');
    insert into public.page_views (perfil_id, rol, pagina) values ('${PERFIL.jugador}', 'jugador', '/menu');
    insert into private.secretos_tareas (nombre, huella)
      values ('cron', '${createHash("sha256").update(SECRETO_TAREAS).digest("hex")}');
  `);
}

const filas = async (tx, sql, parametros) => (await tx.query(sql, parametros)).rows;
const como = (quien, accion) => comoUsuario(db, quien, accion);

beforeAll(async () => {
  db = await crearBaseTemporal();
  await cargarDatos();
});

afterAll(async () => {
  await db?.close();
});

describe("reglas generales de la base", () => {
  test("ninguna tabla pública queda sin RLS", async () => {
    const { rows } = await db.query(`
      select c.relname
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
    `);
    expect(rows).toEqual([]);
  });

  test("nadie de la API puede vaciar tablas con TRUNCATE", async () => {
    const { rows } = await db.query(`
      select table_name, grantee from information_schema.role_table_grants
      where table_schema = 'public' and privilege_type = 'TRUNCATE' and grantee in ('anon', 'authenticated')
    `);
    expect(rows).toEqual([]);
  });

  test("toda función con permisos elevados fija su search_path", async () => {
    const { rows } = await db.query(`
      select p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and p.prosecdef
        and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
    `);
    expect(rows).toEqual([]);
  });
});

describe("visitante sin sesión", () => {
  test.each([
    "perfiles",
    "plantel",
    "fuerza_tests",
    "pliegues",
    "pesos",
    "wellness",
    "post_partido",
    "post_partido_golpes",
    "partidos_hacoaj",
    "eventos_calendario",
    "page_views",
    "push_suscripciones",
    "torneo_partidos",
  ])("no puede leer %s", async (tabla) => {
    await expect(como(null, (tx) => tx.query(`select * from public.${tabla}`))).rejects.toThrow(SIN_PERMISO);
  });

  test.each([
    ["agregar_jugador", `select public.agregar_jugador('{"nombre":"Intruso"}'::jsonb)`],
    ["eliminar_jugador", `select public.eliminar_jugador('${PERFIL.jugador}')`],
    ["push_destinatarios", "select * from public.push_destinatarios()"],
    ["guardar_tests_fuerza", `select public.guardar_tests_fuerza('pecho', '[]'::jsonb)`],
  ])("no puede ejecutar %s", async (_, sql) => {
    await expect(como(null, (tx) => tx.query(sql))).rejects.toThrow(SIN_PERMISO);
  });
});

describe("jugador", () => {
  test("ve solo su propio perfil", async () => {
    const perfiles = await como(AUTH.jugador, (tx) => filas(tx, "select id from public.perfiles"));
    expect(perfiles).toEqual([{ id: PERFIL.jugador }]);
  });

  test.each([
    ["fuerza_tests"],
    ["pliegues"],
    ["pesos"],
    ["wellness"],
    ["push_suscripciones"],
  ])("en %s ve solo lo suyo", async (tabla) => {
    const registros = await como(AUTH.jugador, (tx) => filas(tx, `select perfil_id from public.${tabla}`));
    expect(registros).toEqual([{ perfil_id: PERFIL.jugador }]);
  });

  test("en el plantel ve a los compañeros, sin su fecha de nacimiento", async () => {
    const plantel = await como(AUTH.jugador, (tx) => filas(tx, "select * from public.plantel"));
    expect(plantel.length).toBeGreaterThanOrEqual(2);
    expect(plantel[0]).not.toHaveProperty("fecha_nacimiento");
    expect(plantel[0]).not.toHaveProperty("usuario");
  });

  test("no puede subirse el rol a administrador", async () => {
    const rol = await como(AUTH.jugador, async (tx) => {
      await tx.query("update public.perfiles set rol = 'administrador' where id = $1", [PERFIL.jugador]);
      return (await filas(tx, "select rol from public.perfiles where id = $1", [PERFIL.jugador]))[0].rol;
    });
    expect(rol).toBe("jugador");
  });

  test("no puede crear perfiles", async () => {
    await expect(
      como(AUTH.jugador, (tx) => tx.query("insert into public.perfiles (nombre) values ('Nuevo')")),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("no puede cargarse un test de fuerza", async () => {
    await expect(
      como(AUTH.jugador, (tx) =>
        tx.query("insert into public.fuerza_tests (perfil_id, tipo, fecha_test) values ($1, 'pecho', '2026-02-01')", [
          PERFIL.jugador,
        ]),
      ),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("no puede borrar sus mediciones", async () => {
    const quedan = await como(AUTH.jugador, async (tx) => {
      await tx.query("delete from public.fuerza_tests");
      return (await filas(tx, "select count(*)::int as n from public.fuerza_tests"))[0].n;
    });
    expect(quedan).toBe(1);
  });

  test("contesta su wellness sin indicar quién es", async () => {
    const [fila] = await como(AUTH.jugador, (tx) =>
      filas(tx, "insert into public.wellness (sueno, estres, fatiga, dolor) values (8, 2, 3, 1) returning perfil_id"),
    );
    expect(fila.perfil_id).toBe(PERFIL.jugador);
  });

  test("no puede contestar a nombre de otro", async () => {
    await expect(
      como(AUTH.jugador, (tx) =>
        tx.query("insert into public.wellness (perfil_id, sueno, estres, fatiga, dolor) values ($1, 8, 2, 3, 1)", [
          PERFIL.otroJugador,
        ]),
      ),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("no puede editar una encuesta ya enviada", async () => {
    const valor = await como(AUTH.jugador, async (tx) => {
      await tx.query("update public.wellness set sueno = 10");
      return (await filas(tx, "select sueno from public.wellness"))[0].sueno;
    });
    expect(valor).toBe(7);
  });

  test("no ve el calendario interno ni las visitas", async () => {
    const [eventos, visitas] = await como(AUTH.jugador, async (tx) => [
      await filas(tx, "select id from public.eventos_calendario"),
      await filas(tx, "select id from public.page_views"),
    ]);
    expect(eventos).toEqual([]);
    expect(visitas).toEqual([]);
  });

  test("registra su visita con su rol real", async () => {
    await expect(
      como(AUTH.jugador, (tx) => tx.query("insert into public.page_views (pagina) values ('/fuerza')")),
    ).resolves.not.toThrow();
  });

  test("no puede registrar una visita como administrador", async () => {
    await expect(
      como(AUTH.jugador, (tx) => tx.query("insert into public.page_views (pagina, rol) values ('/panel', 'administrador')")),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("no puede cargar partidos", async () => {
    await expect(
      como(AUTH.jugador, (tx) =>
        tx.query(
          "insert into public.partidos_hacoaj (fecha, rival, condicion, goles_hacoaj, goles_rival) values ('2026-05-01', 'Rival', 'Local', 1, 0)",
        ),
      ),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test.each([
    ["agregar_jugador", `select public.agregar_jugador('{"nombre":"Intruso"}'::jsonb)`, /Solo el administrador/],
    ["editar_jugador", `select public.editar_jugador('${PERFIL.jugador}', '{"rol":"administrador"}'::jsonb)`, /Solo el administrador/],
    ["eliminar_jugador", `select public.eliminar_jugador('${PERFIL.otroJugador}')`, /Solo el administrador/],
    ["push_destinatarios", "select * from public.push_destinatarios()", /Solo el cuerpo técnico/],
    ["crear_cuenta", "select private.crear_cuenta('intruso', 'clave123')", SIN_PERMISO],
  ])("no puede ejecutar %s", async (_, sql, error) => {
    await expect(como(AUTH.jugador, (tx) => tx.query(sql))).rejects.toThrow(error);
  });
});

describe("técnico", () => {
  test("ve a todo su plantel y sus mediciones, pero no al administrador", async () => {
    const [perfiles, tests] = await como(AUTH.tecnico, async (tx) => [
      await filas(tx, "select id from public.perfiles"),
      await filas(tx, "select id from public.fuerza_tests"),
    ]);
    expect(perfiles).toHaveLength(4);
    expect(perfiles).not.toContainEqual({ id: PERFIL.admin });
    expect(tests).toHaveLength(2);
  });

  test("carga tests de fuerza", async () => {
    await expect(
      como(AUTH.tecnico, (tx) =>
        tx.query("insert into public.fuerza_tests (perfil_id, tipo, fecha_test) values ($1, 'sentadilla', '2026-02-01')", [
          PERFIL.jugador,
        ]),
      ),
    ).resolves.not.toThrow();
  });

  test("crea un jugador sin login, que entra a su división", async () => {
    const [fila] = await como(AUTH.tecnico, async (tx) => {
      await tx.query(`select public.crear_jugador_en_division('{"nombre":"Jugador Nuevo"}'::jsonb)`);
      return filas(tx, "select estado, auth_user_id from public.perfiles where nombre = 'Jugador Nuevo'");
    });
    expect(fila).toEqual({ estado: "activo", auth_user_id: null });
  });

  test.each([
    ["inactivo sin login", "('Nuevo I', 'jugador', 'inactivo', null)"],
    ["activo", "('Nuevo A', 'jugador', 'activo', null)"],
    ["administrador", "('Nuevo B', 'administrador', 'inactivo', null)"],
    ["con usuario de login", "('Nuevo C', 'jugador', 'inactivo', 'nuevoc')"],
  ])("no puede crear un perfil %s", async (_, valores) => {
    await expect(
      como(AUTH.tecnico, (tx) => tx.query(`insert into public.perfiles (nombre, rol, estado, usuario) values ${valores}`)),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("no puede editar perfiles", async () => {
    const rol = await como(AUTH.tecnico, async (tx) => {
      await tx.query("update public.perfiles set rol = 'administrador' where id = $1", [PERFIL.tecnico]);
      return (await filas(tx, "select rol from public.perfiles where id = $1", [PERFIL.tecnico]))[0].rol;
    });
    expect(rol).toBe("tecnico");
  });

  test("no ve Analytics", async () => {
    expect(await como(AUTH.tecnico, (tx) => filas(tx, "select id from public.page_views"))).toEqual([]);
  });

  test("no puede cargar partidos", async () => {
    await expect(
      como(AUTH.tecnico, (tx) =>
        tx.query(
          "insert into public.partidos_hacoaj (fecha, rival, condicion, goles_hacoaj, goles_rival) values ('2026-05-01', 'Rival', 'Local', 1, 0)",
        ),
      ),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("no puede eliminar jugadores", async () => {
    await expect(
      como(AUTH.tecnico, (tx) => tx.query(`select public.eliminar_jugador('${PERFIL.jugador}')`)),
    ).rejects.toThrow(/Solo el administrador/);
  });

  test("puede pedir los dispositivos de los jugadores activos para enviar avisos", async () => {
    const destinos = await como(AUTH.tecnico, (tx) => filas(tx, "select perfil_id from public.push_destinatarios()"));
    expect(destinos).toHaveLength(2);
  });
});

describe("administrador", () => {
  test("ve Analytics", async () => {
    expect(await como(AUTH.admin, (tx) => filas(tx, "select id from public.page_views"))).toHaveLength(1);
  });

  test("crea un jugador con login y la contraseña queda cifrada", async () => {
    const cuenta = await como(AUTH.admin, async (tx) => {
      await tx.query(
        `select public.agregar_jugador('{"nombre":"Con Login","usuario":"ConLogin","contrasena":"clave-de-prueba"}'::jsonb)`,
      );
      await tx.exec("reset role");
      const [fila] = await filas(
        tx,
        `select u.encrypted_password,
                u.encrypted_password = extensions.crypt('clave-de-prueba', u.encrypted_password) as coincide,
                p.usuario
         from public.perfiles p join auth.users u on u.id = p.auth_user_id
         where p.nombre = 'Con Login'`,
      );
      return fila;
    });
    expect(cuenta.usuario).toBe("conlogin");
    expect(cuenta.coincide).toBe(true);
    expect(cuenta.encrypted_password).not.toContain("clave-de-prueba");
  });

  test("no puede repetir un nombre aunque cambien tildes o mayúsculas", async () => {
    await expect(
      como(AUTH.admin, (tx) => tx.query(`select public.agregar_jugador('{"nombre":"  TÉCNICO   prueba "}'::jsonb)`)),
    ).rejects.toThrow(/Ya existe/);
  });

  test("no puede repetir un usuario de login", async () => {
    await expect(
      como(AUTH.admin, (tx) =>
        tx.query(`select public.agregar_jugador('{"nombre":"Otra Persona","usuario":"jugador","contrasena":"clave-123"}'::jsonb)`),
      ),
    ).rejects.toThrow(/ya está en uso/);
  });

  test("no acepta contraseñas de menos de 6 caracteres", async () => {
    await expect(
      como(AUTH.admin, (tx) =>
        tx.query(`select public.agregar_jugador('{"nombre":"Clave Corta","usuario":"clavecorta","contrasena":"123"}'::jsonb)`),
      ),
    ).rejects.toThrow(/al menos 6/);
  });

  test("no puede cambiarse su propio rol", async () => {
    await expect(
      como(AUTH.admin, (tx) => tx.query(`select public.editar_jugador('${PERFIL.admin}', '{"rol":"jugador"}'::jsonb)`)),
    ).rejects.toThrow(/propio rol/);
  });

  test("no puede eliminarse a sí mismo", async () => {
    await expect(
      como(AUTH.admin, (tx) => tx.query(`select public.eliminar_jugador('${PERFIL.admin}')`)),
    ).rejects.toThrow(/eliminarte a vos mismo/);
  });

  test("al eliminar a un jugador se borran sus datos y su cuenta", async () => {
    const resultado = await como(AUTH.admin, async (tx) => {
      await tx.query(`select public.eliminar_jugador('${PERFIL.otroJugador}')`);
      await tx.exec("reset role");
      return (
        await filas(
          tx,
          `select (select count(*)::int from public.perfiles where id = $1) as perfiles,
                  (select count(*)::int from public.fuerza_tests where perfil_id = $1) as tests,
                  (select count(*)::int from auth.users where id = $2) as cuentas`,
          [PERFIL.otroJugador, AUTH.otroJugador],
        )
      )[0];
    });
    expect(resultado).toEqual({ perfiles: 0, tests: 0, cuentas: 0 });
  });
});

describe("tareas automáticas", () => {
  test.each([
    ["sin secreto", ""],
    ["con un secreto incorrecto", "secreto-falso"],
  ])("no entregan datos %s", async (_, secreto) => {
    await expect(
      como(null, (tx) => tx.query("select public.tareas_cumples_pendientes($1)", [secreto])),
    ).rejects.toThrow(/No autorizado/);
  });

  test("con el secreto correcto responden", async () => {
    const [fila] = await como(null, (tx) =>
      filas(tx, "select public.tareas_cumples_pendientes($1) as datos", [SECRETO_TAREAS]),
    );
    expect(fila.datos).toHaveProperty("ya_hecho", false);
  });

  test("el secreto no se guarda en la base, solo su huella", async () => {
    const { rows } = await db.query("select huella from private.secretos_tareas");
    expect(rows[0].huella).not.toContain(SECRETO_TAREAS);
    expect(rows[0].huella).toHaveLength(64);
  });
});
