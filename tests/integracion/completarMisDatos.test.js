import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { comoUsuario, crearBaseTemporal } from "./apoyo/baseTemporal";

// completar_mis_datos: el jugador completa SU fecha de nacimiento, posición y pierna hábil, solo lo que le falta.
// Personas ficticias sobre una base temporal en memoria.

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AUTH = { sinDatos: uuid(1), conPosicion: uuid(2), tecnico: uuid(3) };
const PERFIL = { sinDatos: uuid(21), conPosicion: uuid(22), tecnico: uuid(23), otro: uuid(24) };

let db;
const filas = async (tx, sql, parametros) => (await tx.query(sql, parametros)).rows;
const como = (quien, accion) => comoUsuario(db, quien, accion);
const completar = (tx, fecha, posicion, pierna) =>
  tx.query("select public.completar_mis_datos($1::date, $2, $3)", [fecha, posicion, pierna]);
const datosDe = async (tx, id) =>
  (await filas(tx, "select fecha_nacimiento::text as fn, posicion, pierna_habil from public.perfiles where id = $1", [id]))[0];

beforeAll(async () => {
  db = await crearBaseTemporal();
  await db.exec(`
    insert into auth.users (id, email) values
      ('${AUTH.sinDatos}', 'sindatos@hacoaj.test'), ('${AUTH.conPosicion}', 'conposicion@hacoaj.test'),
      ('${AUTH.tecnico}', 'tecnico@hacoaj.test');
    insert into public.perfiles (id, auth_user_id, nombre, rol, posicion) values
      ('${PERFIL.sinDatos}', '${AUTH.sinDatos}', 'Sin Datos', 'jugador', null),
      ('${PERFIL.conPosicion}', '${AUTH.conPosicion}', 'Con Posicion', 'jugador', 'Arquero'),
      ('${PERFIL.tecnico}', '${AUTH.tecnico}', 'Tecnico', 'tecnico', null),
      ('${PERFIL.otro}', null, 'Otro Jugador', 'jugador', null);
  `);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe("completar_mis_datos", () => {
  test("el jugador completa sus tres datos", async () => {
    const datos = await como(AUTH.sinDatos, async (tx) => {
      await completar(tx, "2008-04-15", "Volante", "Izquierda");
      return datosDe(tx, PERFIL.sinDatos);
    });
    expect(datos).toEqual({ fn: "2008-04-15", posicion: "Volante", pierna_habil: "Izquierda" });
  });

  test("lo que ya estaba cargado no se pisa (la posición la había puesto el administrador)", async () => {
    const datos = await como(AUTH.conPosicion, async (tx) => {
      await completar(tx, "2009-01-10", "Delantero", "Derecha");
      return datosDe(tx, PERFIL.conPosicion);
    });
    expect(datos).toEqual({ fn: "2009-01-10", posicion: "Arquero", pierna_habil: "Derecha" });
  });

  test("solo toca su propio perfil", async () => {
    const otro = await como(AUTH.sinDatos, async (tx) => {
      await completar(tx, "2008-04-15", "Volante", "Izquierda");
      await tx.exec("reset role");
      return datosDe(tx, PERFIL.otro);
    });
    expect(otro).toEqual({ fn: null, posicion: null, pierna_habil: null });
  });

  test.each([
    ["sin fecha", [null, "Volante", "Derecha"], /Falta la fecha/],
    ["fecha de antes de 1950", ["1940-01-01", "Volante", "Derecha"], /no es válida/],
    ["fecha de alguien con menos de 8 años", ["2025-01-01", "Volante", "Derecha"], /no es válida/],
    ["posición fuera de la lista", ["2008-04-15", "Mediocampista", "Derecha"], /posición/],
    ["Ambidiestro", ["2008-04-15", "Volante", "Ambidiestro"], /pierna/],
  ])("rechaza %s", async (_, [fecha, posicion, pierna], error) => {
    await expect(como(AUTH.sinDatos, (tx) => completar(tx, fecha, posicion, pierna))).rejects.toThrow(error);
  });

  test("no es para técnicos ni para quien no inició sesión", async () => {
    await expect(como(AUTH.tecnico, (tx) => completar(tx, "1990-01-01", "Volante", "Derecha"))).rejects.toThrow(/solo para jugadores/);
    await expect(como(null, (tx) => completar(tx, "2008-04-15", "Volante", "Derecha"))).rejects.toThrow(/permission denied/);
  });
});
