import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { comoUsuario, crearBaseTemporal } from "./apoyo/baseTemporal";

// Divisiones (planteles): quién ve qué, quién carga qué, quién mueve a quién, el estado automático y los
// cumpleaños por división. Todo con personas ficticias sobre una base temporal en memoria.

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const AUTH = {
  admin: uuid(1),
  superior: uuid(2),
  tecPrimera: uuid(3),
  tec4ta: uuid(4),
  schmitt: uuid(5),
  soloPrimera: uuid(6),
  juvenil: uuid(7),
};
const PERFIL = {
  admin: uuid(21),
  superior: uuid(22),
  tecPrimera: uuid(23),
  tec4ta: uuid(24),
  schmitt: uuid(25), // Primera D y 4ta a la vez
  soloPrimera: uuid(26),
  juvenil: uuid(27), // solo 4ta
  exPrimera: uuid(28), // estuvo en Primera, ya no
  staff4ta: uuid(29),
  prueba: uuid(30), // cuenta de prueba del club, solo en la división Prueba
};
const SECRETO_TAREAS = "secreto-solo-para-pruebas";
const SIN_PERMISO = /permission denied|row-level security/;

let db;
let DIV;

const filas = async (tx, sql, parametros) => (await tx.query(sql, parametros)).rows;
const como = (quien, accion) => comoUsuario(db, quien, accion);
const ids = (lista) => lista.map((f) => f.id ?? f.perfil_id).sort();

async function cargarDatos() {
  const usuarios = Object.entries(AUTH)
    .map(([nombre, id]) => `('${id}', '${nombre}@hacoaj.test')`)
    .join(", ");
  await db.exec(`
    insert into auth.users (id, email) values ${usuarios};

    insert into public.perfiles (id, auth_user_id, nombre, rol) values
      ('${PERFIL.admin}', '${AUTH.admin}', 'Admin', 'administrador'),
      ('${PERFIL.superior}', '${AUTH.superior}', 'Superior', 'tecnico_superior'),
      ('${PERFIL.tecPrimera}', '${AUTH.tecPrimera}', 'Técnico Primera', 'tecnico'),
      ('${PERFIL.tec4ta}', '${AUTH.tec4ta}', 'Técnico Cuarta', 'tecnico'),
      ('${PERFIL.schmitt}', '${AUTH.schmitt}', 'Benjamin Schmitt', 'jugador'),
      ('${PERFIL.soloPrimera}', '${AUTH.soloPrimera}', 'Solo Primera', 'jugador'),
      ('${PERFIL.juvenil}', '${AUTH.juvenil}', 'Juvenil Cuarta', 'jugador'),
      ('${PERFIL.exPrimera}', null, 'Ex Primera', 'jugador'),
      ('${PERFIL.staff4ta}', null, 'Staff Cuarta', 'staff'),
      ('${PERFIL.prueba}', null, 'Primera Hacoaj', 'jugador');

    -- Cumple años hoy el juvenil (y también el administrador, que no tiene cumpleaños en la app).
    update public.perfiles
       set fecha_nacimiento = make_date(2000, extract(month from private.hoy())::int, extract(day from private.hoy())::int)
     where id in ('${PERFIL.juvenil}', '${PERFIL.admin}', '${PERFIL.prueba}');

    insert into public.division_integrantes (perfil_id, division_id, desde, hasta)
    select x.perfil, d.id, x.desde::date, x.hasta::date
    from (values
      ('${PERFIL.tecPrimera}'::uuid, 'primera-d', '2024-01-01', null),
      ('${PERFIL.tec4ta}'::uuid, '4ta-afa', '2024-01-01', null),
      ('${PERFIL.schmitt}'::uuid, 'primera-d', '2026-01-01', null),
      ('${PERFIL.schmitt}'::uuid, '4ta-afa', '2026-01-01', null),
      ('${PERFIL.soloPrimera}'::uuid, 'primera-d', '2024-01-01', null),
      ('${PERFIL.juvenil}'::uuid, '4ta-afa', '2026-01-01', null),
      ('${PERFIL.exPrimera}'::uuid, 'primera-d', '2024-01-01', '2025-06-01'),
      ('${PERFIL.staff4ta}'::uuid, '4ta-afa', '2024-01-01', null),
      ('${PERFIL.prueba}'::uuid, 'prueba', '2000-01-01', null)
    ) as x (perfil, slug, desde, hasta)
    join public.divisiones d on d.slug = x.slug;

    insert into public.fuerza_tests (perfil_id, tipo, fecha_test, rm_estimado) values
      ('${PERFIL.schmitt}', 'pecho', '2026-03-01', 80),
      ('${PERFIL.soloPrimera}', 'pecho', '2026-03-01', 90),
      ('${PERFIL.juvenil}', 'pecho', '2026-03-01', 70),
      ('${PERFIL.exPrimera}', 'pecho', '2025-03-01', 95),
      ('${PERFIL.prueba}', 'pecho', '2003-12-18', 90);
    insert into public.resistencia_tests (perfil_id, fecha, resultado, nivel, pasada) values
      ('${PERFIL.schmitt}', '2026-10-19', '18.5', 18, 5),
      ('${PERFIL.soloPrimera}', '2026-10-19', '17.2', 17, 2),
      ('${PERFIL.juvenil}', '2026-10-19', '16.9', 16, 9);
    insert into public.wellness (perfil_id, sueno, estres, fatiga, dolor) values
      ('${PERFIL.schmitt}', 7, 3, 4, 2),
      ('${PERFIL.soloPrimera}', 6, 4, 4, 3),
      ('${PERFIL.juvenil}', 8, 2, 2, 1);
    insert into public.push_suscripciones (perfil_id, endpoint, p256dh, auth) values
      ('${PERFIL.admin}', 'https://push.test/admin', 'k', 'a'),
      ('${PERFIL.superior}', 'https://push.test/superior', 'k', 'a'),
      ('${PERFIL.tecPrimera}', 'https://push.test/tec-primera', 'k', 'a'),
      ('${PERFIL.tec4ta}', 'https://push.test/tec-4ta', 'k', 'a'),
      ('${PERFIL.schmitt}', 'https://push.test/schmitt', 'k', 'a'),
      ('${PERFIL.soloPrimera}', 'https://push.test/solo-primera', 'k', 'a'),
      ('${PERFIL.juvenil}', 'https://push.test/juvenil', 'k', 'a');
    insert into private.secretos_tareas (nombre, huella)
      values ('cron', '${createHash("sha256").update(SECRETO_TAREAS).digest("hex")}');
  `);
  const { rows } = await db.query("select slug, id from public.divisiones");
  DIV = Object.fromEntries(rows.map((r) => [r.slug, r.id]));
}

beforeAll(async () => {
  db = await crearBaseTemporal();
  await cargarDatos();
});

afterAll(async () => {
  await db?.close();
});

describe("estructura", () => {
  test("existen las 4 divisiones más Prueba", () => {
    expect(Object.keys(DIV).sort()).toEqual(["4ta-afa", "5ta-afa", "6ta-afa", "primera-d", "prueba"]);
  });

  test("el estado se calcula solo: activo con alguna división abierta, inactivo sin ninguna", async () => {
    const { rows } = await db.query("select id, estado from public.perfiles where id = any ($1)", [
      [PERFIL.schmitt, PERFIL.exPrimera, PERFIL.staff4ta],
    ]);
    const estado = Object.fromEntries(rows.map((r) => [r.id, r.estado]));
    expect(estado).toEqual({ [PERFIL.schmitt]: "activo", [PERFIL.exPrimera]: "inactivo", [PERFIL.staff4ta]: "activo" });
  });

  test("nadie escribe directo en las tablas de divisiones", async () => {
    await expect(
      como(AUTH.superior, (tx) =>
        tx.query("insert into public.division_integrantes (perfil_id, division_id, desde) values ($1, $2, '2026-01-01')", [
          PERFIL.juvenil,
          DIV["5ta-afa"],
        ]),
      ),
    ).rejects.toThrow(SIN_PERMISO);
  });
});

describe("técnico de 4ta", () => {
  test("ve solo a la gente de 4ta (Schmitt incluido) y a sí mismo", async () => {
    const perfiles = await como(AUTH.tec4ta, (tx) => filas(tx, "select id from public.perfiles"));
    expect(ids(perfiles)).toEqual([PERFIL.tec4ta, PERFIL.schmitt, PERFIL.juvenil, PERFIL.staff4ta].sort());
  });

  test("ve las mediciones y encuestas solo de su gente", async () => {
    const [tests, wellness] = await como(AUTH.tec4ta, async (tx) => [
      await filas(tx, "select perfil_id from public.fuerza_tests"),
      await filas(tx, "select perfil_id from public.wellness"),
    ]);
    expect(ids(tests)).toEqual([PERFIL.schmitt, PERFIL.juvenil].sort());
    expect(ids(wellness)).toEqual([PERFIL.schmitt, PERFIL.juvenil].sort());
  });

  test("ve el Yo-Yo solo de su gente y no puede cargarle uno a alguien de Primera", async () => {
    const yoyo = await como(AUTH.tec4ta, (tx) => filas(tx, "select perfil_id from public.resistencia_tests"));
    expect(ids(yoyo)).toEqual([PERFIL.schmitt, PERFIL.juvenil].sort());
    await expect(
      como(AUTH.tec4ta, (tx) =>
        tx.query("insert into public.resistencia_tests (perfil_id, fecha, resultado) values ($1, '2026-11-01', '18.1')", [
          PERFIL.soloPrimera,
        ]),
      ),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("le carga un test a Schmitt y al juvenil", async () => {
    await expect(
      como(AUTH.tec4ta, (tx) =>
        tx.query(
          "insert into public.fuerza_tests (perfil_id, tipo, fecha_test) values ($1, 'sentadilla', '2026-04-01'), ($2, 'sentadilla', '2026-04-01')",
          [PERFIL.schmitt, PERFIL.juvenil],
        ),
      ),
    ).resolves.not.toThrow();
  });

  test("no puede cargarle un test a alguien que solo está en Primera", async () => {
    await expect(
      como(AUTH.tec4ta, (tx) =>
        tx.query("insert into public.fuerza_tests (perfil_id, tipo, fecha_test) values ($1, 'sentadilla', '2026-04-01')", [
          PERFIL.soloPrimera,
        ]),
      ),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("no puede borrar mediciones de Primera", async () => {
    const quedan = await como(AUTH.tec4ta, async (tx) => {
      await tx.query("delete from public.fuerza_tests where perfil_id = $1", [PERFIL.soloPrimera]);
      await tx.exec("reset role");
      return (await filas(tx, "select count(*)::int as n from public.fuerza_tests where perfil_id = $1", [PERFIL.soloPrimera]))[0].n;
    });
    expect(quedan).toBe(1);
  });

  test("solo le escribe avisos a su gente", async () => {
    const destinos = await como(AUTH.tec4ta, (tx) => filas(tx, "select perfil_id from public.push_destinatarios()"));
    expect(ids(destinos)).toEqual([PERFIL.schmitt, PERFIL.juvenil].sort());

    const elegidos = await como(AUTH.tec4ta, (tx) =>
      filas(tx, "select perfil_id from public.push_destinatarios($1)", [[PERFIL.soloPrimera, PERFIL.juvenil]]),
    );
    expect(ids(elegidos)).toEqual([PERFIL.juvenil]);
  });

  test("crea un jugador en 4ta, pero no en Primera", async () => {
    const [nuevo] = await como(AUTH.tec4ta, async (tx) => {
      await tx.query(`select public.crear_jugador_en_division('{"nombre":"Nuevo Juvenil"}'::jsonb, $1)`, [DIV["4ta-afa"]]);
      return filas(tx, "select estado from public.perfiles where nombre = 'Nuevo Juvenil'");
    });
    expect(nuevo).toEqual({ estado: "activo" });

    await expect(
      como(AUTH.tec4ta, (tx) =>
        tx.query(`select public.crear_jugador_en_division('{"nombre":"Otro Nuevo"}'::jsonb, $1)`, [DIV["primera-d"]]),
      ),
    ).rejects.toThrow(/No podés agregar jugadores a esa división/);
  });

  test("no puede mover integrantes", async () => {
    await expect(
      como(AUTH.tec4ta, (tx) => tx.query("select public.division_agregar($1, $2)", [PERFIL.juvenil, DIV["5ta-afa"]])),
    ).rejects.toThrow(/Solo el técnico superior o el administrador/);
    await expect(
      como(AUTH.tec4ta, (tx) => tx.query("select public.division_sacar($1, $2)", [PERFIL.juvenil, DIV["4ta-afa"]])),
    ).rejects.toThrow(/Solo el técnico superior o el administrador/);
  });
});

describe("técnico de Primera", () => {
  test("ve a quien estuvo en Primera (para la línea de tendencia), pero no le carga datos", async () => {
    const tests = await como(AUTH.tecPrimera, (tx) => filas(tx, "select perfil_id from public.fuerza_tests"));
    expect(ids(tests)).toEqual([PERFIL.schmitt, PERFIL.soloPrimera, PERFIL.exPrimera].sort());

    await expect(
      como(AUTH.tecPrimera, (tx) =>
        tx.query("insert into public.fuerza_tests (perfil_id, tipo, fecha_test) values ($1, 'pecho', '2026-04-01')", [
          PERFIL.exPrimera,
        ]),
      ),
    ).rejects.toThrow(SIN_PERMISO);
  });

  test("no ve a los que solo están en 4ta", async () => {
    const perfiles = await como(AUTH.tecPrimera, (tx) => filas(tx, "select id from public.perfiles"));
    expect(ids(perfiles)).not.toContain(PERFIL.juvenil);
    expect(ids(perfiles)).not.toContain(PERFIL.staff4ta);
  });
});

describe("jugador", () => {
  test("ve solo sus propias divisiones", async () => {
    const propias = await como(AUTH.schmitt, (tx) => filas(tx, "select perfil_id from public.division_integrantes"));
    expect(propias.map((f) => f.perfil_id)).toEqual([PERFIL.schmitt, PERFIL.schmitt]);
  });

  test("sigue viendo solo su perfil", async () => {
    expect(await como(AUTH.juvenil, (tx) => filas(tx, "select id from public.perfiles"))).toEqual([{ id: PERFIL.juvenil }]);
  });
});

describe("técnico superior", () => {
  test("ve a todos menos a la cuenta de prueba", async () => {
    const [{ n }] = (await db.query("select count(*)::int as n from public.perfiles")).rows;
    const perfiles = await como(AUTH.superior, (tx) => filas(tx, "select id from public.perfiles"));
    expect(perfiles).toHaveLength(n - 1);
    expect(ids(perfiles)).not.toContain(PERFIL.prueba);
  });

  test("no ve la división Prueba ni los datos de la cuenta de prueba", async () => {
    const [visibles, tests] = await como(AUTH.superior, async (tx) => [
      await filas(tx, "select division_id from public.division_integrantes where division_id = $1", [DIV.prueba]),
      await filas(tx, "select perfil_id from public.fuerza_tests where perfil_id = $1", [PERFIL.prueba]),
    ]);
    expect(visibles).toEqual([]);
    expect(tests).toEqual([]);
  });

  test("no puede sumar a nadie a Prueba", async () => {
    await expect(
      como(AUTH.superior, (tx) => tx.query("select public.division_agregar($1, $2)", [PERFIL.juvenil, DIV.prueba])),
    ).rejects.toThrow(/Solo el administrador/);
  });

  test("caso Benjamin: se va de las dos divisiones, queda inactivo, y vuelve solo a Primera", async () => {
    const resultado = await como(AUTH.superior, async (tx) => {
      await tx.query("select public.division_sacar($1, $2, '2027-01-01')", [PERFIL.schmitt, DIV["primera-d"]]);
      await tx.query("select public.division_sacar($1, $2, '2027-01-01')", [PERFIL.schmitt, DIV["4ta-afa"]]);
      const [{ estado: durante }] = await filas(tx, "select estado from public.perfiles where id = $1", [PERFIL.schmitt]);
      await tx.query("select public.division_agregar($1, $2, '2027-07-01')", [PERFIL.schmitt, DIV["primera-d"]]);
      const [{ estado: despues }] = await filas(tx, "select estado from public.perfiles where id = $1", [PERFIL.schmitt]);
      const periodos = await filas(
        tx,
        `select d.slug, di.desde::text, di.hasta::text
         from public.division_integrantes di join public.divisiones d on d.id = di.division_id
         where di.perfil_id = $1 order by di.desde, d.slug`,
        [PERFIL.schmitt],
      );
      return { durante, despues, periodos };
    });
    expect(resultado.durante).toBe("inactivo");
    expect(resultado.despues).toBe("activo");
    expect(resultado.periodos).toEqual([
      { slug: "4ta-afa", desde: "2026-01-01", hasta: "2027-01-01" },
      { slug: "primera-d", desde: "2026-01-01", hasta: "2027-01-01" },
      { slug: "primera-d", desde: "2027-07-01", hasta: null },
    ]);
  });

  test("no puede sumarlo dos veces a la misma división", async () => {
    await expect(
      como(AUTH.superior, (tx) => tx.query("select public.division_agregar($1, $2)", [PERFIL.schmitt, DIV["4ta-afa"]])),
    ).rejects.toThrow(/Ya está en esa división/);
  });

  test("la vuelta no puede ser antes de la última salida", async () => {
    await expect(
      como(AUTH.superior, (tx) => tx.query("select public.division_agregar($1, $2, '2025-01-01')", [PERFIL.exPrimera, DIV["primera-d"]])),
    ).rejects.toThrow(/anterior a su última salida/);
  });

  test("el técnico superior y el administrador no pueden estar en una división", async () => {
    await expect(
      como(AUTH.superior, (tx) => tx.query("select public.division_agregar($1, $2)", [PERFIL.admin, DIV["primera-d"]])),
    ).rejects.toThrow(/no pertenecen a ninguna división/);
  });

  test("carga datos de cualquiera", async () => {
    await expect(
      como(AUTH.superior, (tx) =>
        tx.query("insert into public.fuerza_tests (perfil_id, tipo, fecha_test) values ($1, 'pecho', '2026-05-01')", [
          PERFIL.juvenil,
        ]),
      ),
    ).resolves.not.toThrow();
  });
});

describe("administrador", () => {
  test("ve la cuenta de prueba y sus datos", async () => {
    const tests = await como(AUTH.admin, (tx) =>
      filas(tx, "select perfil_id from public.fuerza_tests where perfil_id = $1", [PERFIL.prueba]),
    );
    expect(tests).toEqual([{ perfil_id: PERFIL.prueba }]);
  });

  test("la cuenta de prueba no aparece para avisar", async () => {
    const resumen = await como(AUTH.admin, (tx) => filas(tx, "select perfil_id from public.push_resumen_jugadores()"));
    expect(ids(resumen)).not.toContain(PERFIL.prueba);
  });

  test("pasar a Inactivo cierra sus divisiones y Activo lo vuelve a sumar a Primera", async () => {
    const resultado = await como(AUTH.admin, async (tx) => {
      await tx.query(`select public.editar_jugador($1, '{"estado":"inactivo"}'::jsonb)`, [PERFIL.schmitt]);
      const abiertasAlSacarlo = await filas(tx, "select id from public.division_integrantes where perfil_id = $1 and hasta is null", [
        PERFIL.schmitt,
      ]);
      await tx.query(`select public.editar_jugador($1, '{"estado":"activo"}'::jsonb)`, [PERFIL.exPrimera]);
      const abiertas = await filas(
        tx,
        `select d.slug from public.division_integrantes di join public.divisiones d on d.id = di.division_id
         where di.perfil_id = $1 and di.hasta is null`,
        [PERFIL.exPrimera],
      );
      const [{ estado }] = await filas(tx, "select estado from public.perfiles where id = $1", [PERFIL.exPrimera]);
      return { abiertasAlSacarlo, abiertas, estado };
    });
    expect(resultado.abiertasAlSacarlo).toEqual([]);
    expect(resultado.abiertas).toEqual([{ slug: "primera-d" }]);
    expect(resultado.estado).toBe("activo");
  });

  test("un jugador nuevo y activo entra a Primera D", async () => {
    const [fila] = await como(AUTH.admin, async (tx) => {
      await tx.query(`select public.agregar_jugador('{"nombre":"Recién Llegado"}'::jsonb)`);
      return filas(
        tx,
        `select d.slug from public.perfiles p
         join public.division_integrantes di on di.perfil_id = p.id and di.hasta is null
         join public.divisiones d on d.id = di.division_id
         where p.nombre = 'Recién Llegado'`,
      );
    });
    expect(fila).toEqual({ slug: "primera-d" });
  });

  test("al agregar a alguien se puede elegir la división: entra solo ahí", async () => {
    const abiertas = await como(AUTH.admin, async (tx) => {
      await tx.query("select public.agregar_jugador(jsonb_build_object('nombre', 'Nuevo De Quinta', 'division', $1::text))", [
        DIV["5ta-afa"],
      ]);
      return filas(
        tx,
        `select d.slug, p.estado from public.perfiles p
         join public.division_integrantes di on di.perfil_id = p.id and di.hasta is null
         join public.divisiones d on d.id = di.division_id
         where p.nombre = 'Nuevo De Quinta'`,
      );
    });
    expect(abiertas).toEqual([{ slug: "5ta-afa", estado: "activo" }]);
  });

  test("con una división que no existe, no lo agrega", async () => {
    await expect(
      como(AUTH.admin, (tx) =>
        tx.query("select public.agregar_jugador(jsonb_build_object('nombre', 'Fantasma', 'division', $1::text))", [
          "00000000-0000-4000-8000-999999999999",
        ]),
      ),
    ).rejects.toThrow(/no existe/);
  });
});

describe("cumpleaños", () => {
  test("al juvenil lo saludan sus compañeros de 4ta, el técnico superior y el administrador (Prueba no cumple)", async () => {
    const [{ datos }] = await como(null, (tx) =>
      filas(tx, "select public.tareas_cumples_pendientes($1) as datos", [SECRETO_TAREAS]),
    );
    expect(datos.cumpleaneros.map((c) => c.nombre)).toEqual(["Juvenil Cuarta"]);
    const destinos = datos.cumpleaneros[0].destinos.map((d) => d.endpoint).sort();
    expect(destinos).toEqual(
      [
        "https://push.test/admin",
        "https://push.test/juvenil",
        "https://push.test/schmitt",
        "https://push.test/superior",
        "https://push.test/tec-4ta",
      ].sort(),
    );
  });
});
