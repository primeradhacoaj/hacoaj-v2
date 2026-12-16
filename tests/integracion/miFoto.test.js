import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { comoUsuario, crearBaseTemporal } from "./apoyo/baseTemporal";

// Foto propia: cada persona con login sube, ve y borra fotos solo en SU carpeta (`propias/<perfil>/…`) y con
// `cambiar_mi_foto` la deja como suya o la saca. Personas ficticias sobre una base temporal en memoria.

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AUTH = { jugador: uuid(1), tecnico: uuid(2) };
const PERFIL = { jugador: uuid(21), tecnico: uuid(22), otro: uuid(23) };
const carpeta = (perfil) => `propias/${perfil}`;

let db;
const como = (quien, accion) => comoUsuario(db, quien, accion);
const subir = (tx, nombre) => tx.query("insert into storage.objects (bucket_id, name) values ('avatares', $1)", [nombre]);
const cambiar = async (tx, path) => (await tx.query("select public.cambiar_mi_foto($1) as anterior", [path])).rows[0].anterior;
const fotoDe = async (tx, id) => (await tx.query("select foto_path from public.perfiles where id = $1", [id])).rows[0].foto_path;

// Corre la acción esperando un error; devuelve el mensaje (y deshace hasta antes del intento).
async function falla(tx, accion) {
  await tx.exec("savepoint intento");
  try {
    await accion();
  } catch (error) {
    await tx.exec("rollback to savepoint intento");
    return error.message;
  }
  throw new Error("se esperaba un error");
}

beforeAll(async () => {
  db = await crearBaseTemporal();
  await db.exec(`
    insert into storage.buckets (id, name, public) values ('avatares', 'avatares', true) on conflict (id) do nothing;
    insert into auth.users (id, email) values ('${AUTH.jugador}', 'jugador@hacoaj.test'), ('${AUTH.tecnico}', 'tecnico@hacoaj.test');
    insert into public.perfiles (id, auth_user_id, nombre, rol, foto_path) values
      ('${PERFIL.jugador}', '${AUTH.jugador}', 'Jugador Uno', 'jugador', 'vieja-del-admin.jpg'),
      ('${PERFIL.tecnico}', '${AUTH.tecnico}', 'Tecnico Uno', 'tecnico', null),
      ('${PERFIL.otro}', null, 'Otro Jugador', 'jugador', null);
    insert into storage.objects (bucket_id, name) values ('avatares', 'propias/${PERFIL.otro}/ajena.jpg');
  `);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe("foto propia", () => {
  test("el jugador sube una foto a su carpeta y la deja como suya; recibe la anterior", async () => {
    const resultado = await como(AUTH.jugador, async (tx) => {
      const path = `${carpeta(PERFIL.jugador)}/nueva.jpg`;
      await subir(tx, path);
      const anterior = await cambiar(tx, path);
      return { anterior, actual: await fotoDe(tx, PERFIL.jugador) };
    });
    expect(resultado).toEqual({ anterior: "vieja-del-admin.jpg", actual: `${carpeta(PERFIL.jugador)}/nueva.jpg` });
  });

  test("el cuerpo técnico también puede cambiar la suya", async () => {
    const actual = await como(AUTH.tecnico, async (tx) => {
      const path = `${carpeta(PERFIL.tecnico)}/yo.jpg`;
      await subir(tx, path);
      await cambiar(tx, path);
      return fotoDe(tx, PERFIL.tecnico);
    });
    expect(actual).toBe(`${carpeta(PERFIL.tecnico)}/yo.jpg`);
  });

  test("puede sacar su foto", async () => {
    const resultado = await como(AUTH.jugador, async (tx) => ({
      anterior: await cambiar(tx, null),
      actual: await fotoDe(tx, PERFIL.jugador),
    }));
    expect(resultado).toEqual({ anterior: "vieja-del-admin.jpg", actual: null });
  });

  test("no puede subir a la carpeta de otro ni fuera de su carpeta", async () => {
    const errores = await como(AUTH.jugador, async (tx) => [
      await falla(tx, () => subir(tx, `${carpeta(PERFIL.otro)}/intruso.jpg`)),
      await falla(tx, () => subir(tx, "suelta.jpg")),
    ]);
    for (const mensaje of errores) expect(mensaje).toMatch(/row-level security/);
  });

  test("no puede poner como suya una foto de otro, ni una que no existe", async () => {
    const errores = await como(AUTH.jugador, async (tx) => [
      await falla(tx, () => cambiar(tx, `${carpeta(PERFIL.otro)}/ajena.jpg`)),
      await falla(tx, () => cambiar(tx, "vieja-del-admin.jpg")),
      await falla(tx, () => cambiar(tx, `${carpeta(PERFIL.jugador)}/no-existe.jpg`)),
    ]);
    expect(errores).toEqual(["Esa foto no es tuya", "Esa foto no es tuya", "No se encontró la foto subida"]);
  });

  test("solo ve y borra archivos de su carpeta", async () => {
    const resultado = await como(AUTH.jugador, async (tx) => {
      await subir(tx, `${carpeta(PERFIL.jugador)}/mia.jpg`);
      const visibles = (await tx.query("select name from storage.objects where bucket_id = 'avatares' order by name")).rows.map((r) => r.name);
      await tx.query("delete from storage.objects where bucket_id = 'avatares'");
      await tx.exec("reset role");
      const quedan = (await tx.query("select name from storage.objects order by name")).rows.map((r) => r.name);
      return { visibles, quedan };
    });
    expect(resultado.visibles).toEqual([`${carpeta(PERFIL.jugador)}/mia.jpg`]);
    expect(resultado.quedan).toEqual([`${carpeta(PERFIL.otro)}/ajena.jpg`]);
  });

  test("sin sesión no se puede llamar", async () => {
    const { rows } = await db.query("select has_function_privilege('anon', 'public.cambiar_mi_foto(text)', 'execute') as puede");
    expect(rows[0].puede).toBe(false);
  });
});
