import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { comoUsuario, crearBaseTemporal } from "./apoyo/baseTemporal";

// Bloquear el acceso a la app (perfiles.acceso_bloqueado + cambiar_acceso): la persona no puede entrar ni ver nada,
// pero no se borra ningún dato y se puede volver a habilitar. Personas ficticias sobre una base temporal en memoria.

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const AUTH = { admin: uuid(1), tecnico: uuid(2), jugador: uuid(3) };
const PERFIL = { admin: uuid(21), tecnico: uuid(22), jugador: uuid(23), sinLogin: uuid(24) };
const SIN_PERMISO = /permission denied|row-level security|Solo el administrador/;

let db;

const filas = async (tx, sql, parametros) => (await tx.query(sql, parametros)).rows;
const como = (quien, accion) => comoUsuario(db, quien, accion);

beforeAll(async () => {
  db = await crearBaseTemporal();
  await db.exec(`
    insert into auth.users (id, email) values
      ('${AUTH.admin}', 'admin@hacoaj.test'),
      ('${AUTH.tecnico}', 'tecnico@hacoaj.test'),
      ('${AUTH.jugador}', 'jugador@hacoaj.test');
    insert into auth.sessions (user_id) values ('${AUTH.jugador}'), ('${AUTH.jugador}');

    insert into public.perfiles (id, auth_user_id, nombre, rol) values
      ('${PERFIL.admin}', '${AUTH.admin}', 'Admin', 'administrador'),
      ('${PERFIL.tecnico}', '${AUTH.tecnico}', 'Técnico', 'tecnico'),
      ('${PERFIL.jugador}', '${AUTH.jugador}', 'Jugador Que Se Va', 'jugador'),
      ('${PERFIL.sinLogin}', null, 'Sin Login', 'jugador');

    insert into public.division_integrantes (perfil_id, division_id, desde)
    select x.perfil, d.id, '2024-01-01'
    from (values ('${PERFIL.tecnico}'::uuid), ('${PERFIL.jugador}'::uuid)) as x (perfil)
    join public.divisiones d on d.slug = 'primera-d';

    insert into public.fuerza_tests (perfil_id, tipo, fecha_test, rm_estimado)
      values ('${PERFIL.jugador}', 'sentadilla', '2026-03-01', 120);
    insert into public.push_suscripciones (perfil_id, endpoint, p256dh, auth)
      values ('${PERFIL.jugador}', 'https://push.ejemplo/1', 'clave', 'auth');
  `);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe("cambiar_acceso", () => {
  test("el administrador bloquea: se marca, se banea la cuenta, se cierran sesiones y se borran los avisos", async () => {
    const r = await como(AUTH.admin, async (tx) => {
      await tx.query("select public.cambiar_acceso($1, false)", [PERFIL.jugador]);
      await tx.exec("reset role"); // para poder mirar auth.* y las tablas sin RLS (se deshace al terminar)
      return {
        perfil: (await filas(tx, "select acceso_bloqueado, estado from public.perfiles where id = $1", [PERFIL.jugador]))[0],
        baneado: (await filas(tx, "select banned_until > now() as si from auth.users where id = $1", [AUTH.jugador]))[0].si,
        sesiones: (await filas(tx, "select count(*)::int as n from auth.sessions where user_id = $1", [AUTH.jugador]))[0].n,
        avisos: (await filas(tx, "select count(*)::int as n from public.push_suscripciones where perfil_id = $1", [PERFIL.jugador]))[0].n,
        tests: (await filas(tx, "select count(*)::int as n from public.fuerza_tests where perfil_id = $1", [PERFIL.jugador]))[0].n,
      };
    });
    expect(r.perfil.acceso_bloqueado).toBe(true);
    expect(r.perfil.estado).toBe("activo"); // el plantel no cambia: son cosas independientes
    expect(r.baneado).toBe(true);
    expect(r.sesiones).toBe(0);
    expect(r.avisos).toBe(0);
    expect(r.tests).toBe(1); // sus datos siguen
  });

  test("el técnico y el jugador no pueden bloquear a nadie", async () => {
    for (const quien of [AUTH.tecnico, AUTH.jugador]) {
      await expect(
        como(quien, (tx) => tx.query("select public.cambiar_acceso($1, false)", [PERFIL.jugador])),
      ).rejects.toThrow(SIN_PERMISO);
    }
  });

  test("el anónimo no puede ejecutarla", async () => {
    await expect(
      como(null, (tx) => tx.query("select public.cambiar_acceso($1, false)", [PERFIL.jugador])),
    ).rejects.toThrow(/permission denied/);
  });

  test("nadie puede quitarse el acceso a sí mismo", async () => {
    await expect(
      como(AUTH.admin, (tx) => tx.query("select public.cambiar_acceso($1, false)", [PERFIL.admin])),
    ).rejects.toThrow(/a vos mismo/);
  });

  test("no se puede bloquear a quien no tiene usuario", async () => {
    await expect(
      como(AUTH.admin, (tx) => tx.query("select public.cambiar_acceso($1, false)", [PERFIL.sinLogin])),
    ).rejects.toThrow(/no tiene usuario/);
  });
});

describe("una cuenta bloqueada", () => {
  beforeAll(async () => {
    // Como lo haría el administrador (UPDATE directo: el trigger sincroniza igual).
    await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', '{}', true)");
      await tx.query("update public.perfiles set acceso_bloqueado = true where id = $1", [PERFIL.jugador]);
    });
  });

  test("con un token todavía válido no ve nada: la base no le reconoce rol ni perfil", async () => {
    const r = await como(AUTH.jugador, async (tx) => ({
      rol: (await filas(tx, "select private.rol_actual() as r"))[0].r,
      perfil: (await filas(tx, "select private.perfil_id_actual() as p"))[0].p,
      tests: (await filas(tx, "select id from public.fuerza_tests")).length,
    }));
    expect(r.rol).toBeNull();
    expect(r.perfil).toBeNull();
    expect(r.tests).toBe(0);
  });

  test("el cuerpo técnico lo sigue viendo con sus datos", async () => {
    const tests = await como(AUTH.tecnico, (tx) =>
      filas(tx, "select id from public.fuerza_tests where perfil_id = $1", [PERFIL.jugador]),
    );
    expect(tests).toHaveLength(1);
  });

  test("al habilitarlo de nuevo vuelve a entrar y a ver lo suyo", async () => {
    const r = await como(AUTH.admin, async (tx) => {
      await tx.query("select public.cambiar_acceso($1, true)", [PERFIL.jugador]);
      await tx.exec("reset role");
      return (await filas(tx, "select banned_until from auth.users where id = $1", [AUTH.jugador]))[0];
    });
    expect(r.banned_until).toBeNull();
  });
});
