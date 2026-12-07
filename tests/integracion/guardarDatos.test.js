import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { comoUsuario, crearBaseTemporal } from "./apoyo/baseTemporal";

// Funciones de la base que GUARDAN datos (no solo quién puede llamarlas, eso está en permisosBase.test.js):
// que guarden lo que tienen que guardar, que reemplacen en vez de duplicar y que sean "todo o nada".
// Personas ficticias sobre una base temporal en memoria.

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const AUTH = { admin: uuid(1), tecPrimera: uuid(2), jugador: uuid(3) };
const PERFIL = {
  admin: uuid(21),
  tecPrimera: uuid(22),
  jugador: uuid(23), // Primera D, con login
  compa: uuid(24), // Primera D, sin login
  juvenil: uuid(25), // solo 4ta
};

let db;

const filas = async (tx, sql, parametros) => (await tx.query(sql, parametros)).rows;
const como = (quien, accion) => comoUsuario(db, quien, accion);

beforeAll(async () => {
  db = await crearBaseTemporal();
  await db.exec(`
    insert into auth.users (id, email, encrypted_password) values
      ('${AUTH.admin}', 'admin@hacoaj.test', 'x'),
      ('${AUTH.tecPrimera}', 'tecnico@hacoaj.test', 'x'),
      ('${AUTH.jugador}', 'jugador@hacoaj.test', 'hash-viejo');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data) values
      ('${uuid(90)}', '${AUTH.jugador}', '${AUTH.jugador}', 'email', '{"email":"jugador@hacoaj.test"}');
    insert into auth.sessions (user_id) values ('${AUTH.jugador}');

    insert into public.perfiles (id, auth_user_id, usuario, nombre, rol) values
      ('${PERFIL.admin}', '${AUTH.admin}', 'admin', 'Admin', 'administrador'),
      ('${PERFIL.tecPrimera}', '${AUTH.tecPrimera}', 'tecnico', 'Técnico Primera', 'tecnico'),
      ('${PERFIL.jugador}', '${AUTH.jugador}', 'jugador', 'Jugador Primera', 'jugador'),
      ('${PERFIL.compa}', null, null, 'Compañero Primera', 'jugador'),
      ('${PERFIL.juvenil}', null, null, 'Juvenil Cuarta', 'jugador');

    insert into public.division_integrantes (perfil_id, division_id, desde)
    select x.perfil, d.id, '2024-01-01'
    from (values
      ('${PERFIL.tecPrimera}'::uuid, 'primera-d'),
      ('${PERFIL.jugador}'::uuid, 'primera-d'),
      ('${PERFIL.compa}'::uuid, 'primera-d'),
      ('${PERFIL.juvenil}'::uuid, '4ta-afa')
    ) as x (perfil, slug)
    join public.divisiones d on d.slug = x.slug;
  `);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

// ── Cargar datos (guardar_tests_fuerza) ─────────────────────────────────────
const registro = (perfil, extra = {}) => ({
  perfil_id: perfil,
  fecha_test: "2026-10-19",
  peso: 80,
  fecha_peso: "2026-10-19",
  peso_nuevo: true,
  vmp: 0.76,
  carga: 90,
  rm: 120,
  frel: 1.5,
  comentario: "Buen test",
  ...extra,
});
const guardarTests = (tx, tipo, registros) =>
  tx.query("select public.guardar_tests_fuerza($1, $2::jsonb) as n", [tipo, JSON.stringify(registros)]);

describe("guardar_tests_fuerza (Cargar datos)", () => {
  test("el técnico guarda el test y, si el peso es nuevo, también el pesaje", async () => {
    const r = await como(AUTH.tecPrimera, async (tx) => {
      const [{ n }] = (await guardarTests(tx, "sentadilla", [registro(PERFIL.jugador)])).rows;
      return {
        n,
        test: (await filas(tx, "select rm_estimado::float as rm, f_relativa::float as fr, comentario from public.fuerza_tests where perfil_id = $1", [PERFIL.jugador]))[0],
        pesos: await filas(tx, "select peso::float as peso from public.pesos where perfil_id = $1", [PERFIL.jugador]),
      };
    });
    expect(r.n).toBe(1);
    expect(r.test).toEqual({ rm: 120, fr: 1.5, comentario: "Buen test" });
    expect(r.pesos).toEqual([{ peso: 80 }]);
  });

  test("el mismo jugador, tipo y día se REEMPLAZA (no se duplica)", async () => {
    const tests = await como(AUTH.tecPrimera, async (tx) => {
      await guardarTests(tx, "pecho", [registro(PERFIL.jugador, { rm: 70 })]);
      await guardarTests(tx, "pecho", [registro(PERFIL.jugador, { rm: 75 })]);
      return filas(tx, "select rm_estimado::float as rm from public.fuerza_tests where perfil_id = $1 and tipo = 'pecho'", [PERFIL.jugador]);
    });
    expect(tests).toEqual([{ rm: 75 }]);
  });

  test("sin peso nuevo, no toca los pesajes", async () => {
    const pesos = await como(AUTH.tecPrimera, async (tx) => {
      await guardarTests(tx, "sentadilla", [registro(PERFIL.compa, { peso_nuevo: false })]);
      return filas(tx, "select id from public.pesos where perfil_id = $1", [PERFIL.compa]);
    });
    expect(pesos).toEqual([]);
  });

  test("todo o nada: si un registro es de alguien fuera de su división, no se guarda ninguno", async () => {
    const r = await como(AUTH.tecPrimera, async (tx) => {
      await tx.query("savepoint antes");
      let error = null;
      try {
        await guardarTests(tx, "sentadilla", [registro(PERFIL.compa), registro(PERFIL.juvenil)]);
      } catch (e) {
        error = e.message;
        await tx.query("rollback to savepoint antes");
      }
      return { error, guardados: await filas(tx, "select id from public.fuerza_tests where perfil_id = $1", [PERFIL.compa]) };
    });
    expect(r.error).toMatch(/row-level security/);
    expect(r.guardados).toEqual([]);
  });
});

// ── Cargar partido (guardar_partido_hacoaj) ─────────────────────────────────
const partido = (extra = {}) => ({
  fecha: "2026-09-12",
  rival: "Club Rival",
  condicion: "Local",
  goles_hacoaj: 2,
  goles_rival: 1,
  formacion: "4-4-2",
  capitan_id: PERFIL.jugador,
  jugadores: [
    { perfil_id: PERFIL.jugador, posicion: "Volante", titular: true, minutos: 90 },
    { perfil_id: PERFIL.compa, posicion: "Delantero", titular: false, minutos: 30 },
  ],
  goles: [
    { perfil_id: PERFIL.jugador, asistencia_de_id: PERFIL.compa, minuto: 10 },
    { perfil_id: PERFIL.compa, asistencia_de_id: "", minuto: "" }, // minuto desconocido
  ],
  cambios: [{ entra_id: PERFIL.compa, sale_id: PERFIL.jugador, minuto: 60 }],
  tarjetas: [{ perfil_id: PERFIL.jugador, tipo: "amarilla" }],
  ...extra,
});
const guardarPartido = (tx, p) => tx.query("select public.guardar_partido_hacoaj($1::jsonb) as id", [JSON.stringify(p)]);

describe("guardar_partido_hacoaj (Cargar partido)", () => {
  test("el administrador guarda el partido con jugadores, goles, cambios y tarjetas", async () => {
    const r = await como(AUTH.admin, async (tx) => {
      const [{ id }] = (await guardarPartido(tx, partido())).rows;
      const contar = async (tabla) =>
        (await filas(tx, `select count(*)::int as n from public.${tabla} where partido_id = $1`, [id]))[0].n;
      return {
        partido: (await filas(tx, "select rival, goles_hacoaj, capitan_id from public.partidos_hacoaj where id = $1", [id]))[0],
        jugadores: await contar("partidos_hacoaj_jugadores"),
        goles: await filas(tx, "select minuto from public.partidos_hacoaj_goles where partido_id = $1 order by minuto nulls last", [id]),
        cambios: await contar("partidos_hacoaj_cambios"),
        tarjetas: await contar("partidos_hacoaj_tarjetas"),
      };
    });
    expect(r.partido).toEqual({ rival: "Club Rival", goles_hacoaj: 2, capitan_id: PERFIL.jugador });
    expect(r.jugadores).toBe(2);
    expect(r.goles).toEqual([{ minuto: 10 }, { minuto: null }]);
    expect(r.cambios).toBe(1);
    expect(r.tarjetas).toBe(1);
  });

  test("una fecha ya cargada da error y no deja nada a medias", async () => {
    const r = await como(AUTH.admin, async (tx) => {
      await guardarPartido(tx, partido());
      await tx.query("savepoint antes");
      let error = null;
      try {
        await guardarPartido(tx, partido({ rival: "Otro Rival" }));
      } catch (e) {
        error = e.code;
        await tx.query("rollback to savepoint antes");
      }
      return { error, partidos: await filas(tx, "select rival from public.partidos_hacoaj") };
    });
    expect(r.error).toBe("23505");
    expect(r.partidos).toEqual([{ rival: "Club Rival" }]);
  });

  test("un dato inválido (tarjeta que no existe) anula todo el partido", async () => {
    const r = await como(AUTH.admin, async (tx) => {
      await tx.query("savepoint antes");
      let error = null;
      try {
        await guardarPartido(tx, partido({ tarjetas: [{ perfil_id: PERFIL.jugador, tipo: "azul" }] }));
      } catch (e) {
        error = e.code;
        await tx.query("rollback to savepoint antes");
      }
      return { error, partidos: await filas(tx, "select id from public.partidos_hacoaj") };
    });
    expect(r.error).toBe("23514"); // check constraint
    expect(r.partidos).toEqual([]);
  });

  test("el técnico no puede cargar partidos", async () => {
    await expect(como(AUTH.tecPrimera, (tx) => guardarPartido(tx, partido()))).rejects.toThrow(/row-level security/);
  });
});

// ── Encuesta post partido (guardar_post_partido) ────────────────────────────
const guardarPostPartido = (tx, golpes) =>
  tx.query(
    `select public.guardar_post_partido(
       p_fecha_partido => '2026-09-12', p_llegada => 'Bien', p_emocional => 'Media', p_fisica => 'Alta',
       p_categoria => 'Primera D', p_minutos => 90::smallint, p_comentario => 'Partido duro',
       p_golpes => $1::jsonb) as id`,
    [JSON.stringify(golpes)],
  );

describe("guardar_post_partido (encuesta del jugador)", () => {
  test("guarda la encuesta a nombre de quien la contesta, con todos sus golpes", async () => {
    const r = await como(AUTH.jugador, async (tx) => {
      const [{ id }] = (
        await guardarPostPartido(tx, [
          { tipo_golpe: "Golpe/contusión", ubicacion_golpe: "Rodilla", lado_golpe: "Derecho", comentario_lesion: "" },
          { tipo_golpe: "Calambre", ubicacion_golpe: "", lado_golpe: "", comentario_lesion: "Al final" },
        ])
      ).rows;
      return {
        encuesta: (await filas(tx, "select perfil_id, minutos from public.post_partido where id = $1", [id]))[0],
        golpes: await filas(tx, "select tipo_golpe, lado_golpe from public.post_partido_golpes where post_partido_id = $1 order by tipo_golpe", [id]),
      };
    });
    expect(r.encuesta).toEqual({ perfil_id: PERFIL.jugador, minutos: 90 });
    expect(r.golpes).toEqual([
      { tipo_golpe: "Calambre", lado_golpe: null },
      { tipo_golpe: "Golpe/contusión", lado_golpe: "Derecho" },
    ]);
  });

  test("un golpe inválido anula toda la encuesta (no queda una encuesta sin sus golpes)", async () => {
    const r = await como(AUTH.jugador, async (tx) => {
      await tx.query("savepoint antes");
      let error = null;
      try {
        await guardarPostPartido(tx, [{ tipo_golpe: "Golpe", ubicacion_golpe: "Tobillo", lado_golpe: "Arriba" }]);
      } catch (e) {
        error = e.code;
        await tx.query("rollback to savepoint antes");
      }
      return { error, encuestas: await filas(tx, "select id from public.post_partido") };
    });
    expect(r.error).toBe("23514");
    expect(r.encuestas).toEqual([]);
  });
});

// ── Editar cuentas (editar_jugador) ─────────────────────────────────────────
describe("editar_jugador (cuentas de login)", () => {
  test("renombrar el usuario cambia el login en Auth y en el perfil", async () => {
    const r = await como(AUTH.admin, async (tx) => {
      await tx.query(`select public.editar_jugador($1, '{"usuario":"Nuevo.Usuario"}'::jsonb)`, [PERFIL.jugador]);
      await tx.exec("reset role");
      return {
        usuario: (await filas(tx, "select usuario from public.perfiles where id = $1", [PERFIL.jugador]))[0].usuario,
        email: (await filas(tx, "select email from auth.users where id = $1", [AUTH.jugador]))[0].email,
        identidad: (await filas(tx, "select identity_data ->> 'email' as email from auth.identities where user_id = $1", [AUTH.jugador]))[0].email,
      };
    });
    expect(r).toEqual({ usuario: "nuevo.usuario", email: "nuevo.usuario@hacoaj.test", identidad: "nuevo.usuario@hacoaj.test" });
  });

  test("restablecer la contraseña la cifra y cierra las sesiones abiertas", async () => {
    const r = await como(AUTH.admin, async (tx) => {
      await tx.query(`select public.editar_jugador($1, '{"contrasena":"clave-nueva-123"}'::jsonb)`, [PERFIL.jugador]);
      await tx.exec("reset role");
      const [usuario] = await filas(tx, "select encrypted_password from auth.users where id = $1", [AUTH.jugador]);
      return {
        cifrada: usuario.encrypted_password.startsWith("$2"),
        coincide: (
          await filas(tx, "select extensions.crypt('clave-nueva-123', $1) = $1 as ok", [usuario.encrypted_password])
        )[0].ok,
        sesiones: (await filas(tx, "select count(*)::int as n from auth.sessions where user_id = $1", [AUTH.jugador]))[0].n,
      };
    });
    expect(r).toEqual({ cifrada: true, coincide: true, sesiones: 0 });
  });

  test("dar acceso a quien no tenía login crea su cuenta", async () => {
    const r = await como(AUTH.admin, async (tx) => {
      await tx.query(`select public.editar_jugador($1, '{"usuario":"compa","contrasena":"clave-123"}'::jsonb)`, [PERFIL.compa]);
      await tx.exec("reset role");
      const [perfil] = await filas(tx, "select auth_user_id, usuario from public.perfiles where id = $1", [PERFIL.compa]);
      const [cuenta] = await filas(tx, "select email from auth.users where id = $1", [perfil.auth_user_id]);
      return { usuario: perfil.usuario, email: cuenta?.email };
    });
    expect(r).toEqual({ usuario: "compa", email: "compa@hacoaj.test" });
  });
});
