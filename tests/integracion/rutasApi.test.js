import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { GET as getCalendario } from "@/app/api/calendario/route";
import { GET as getCumples } from "@/app/api/cron/cumples/route";
import { POST as postPush } from "@/app/api/push/enviar/route";
import { obtenerEventosDelMes } from "@/lib/data/calendario";
import { obtenerDivisiones } from "@/lib/data/divisiones";
import { enviarADispositivos, enviarPush } from "@/lib/pushServidor";
import { rpcConSecreto } from "@/lib/rpcConSecreto";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/data/calendario", () => ({ obtenerEventosDelMes: vi.fn() }));
vi.mock("@/lib/data/divisiones", () => ({ SLUG_PRIMERA: "primera-d", obtenerDivisiones: vi.fn() }));
vi.mock("@/lib/pushServidor", () => ({ enviarPush: vi.fn(), enviarADispositivos: vi.fn() }));
vi.mock("@/lib/rpcConSecreto", () => ({ rpcConSecreto: vi.fn() }));

const conSesion = () => {
  const cliente = { auth: { getUser: async () => ({ data: { user: { id: "usuario-1" } } }) } };
  createClient.mockResolvedValue(cliente);
  return cliente;
};
const sinSesion = () => createClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: null } }) } });

const pedidoPush = (cuerpo) =>
  new Request("http://localhost/api/push/enviar", { method: "POST", body: JSON.stringify(cuerpo) });
const AVISO = { titulo: "Hola", mensaje: "Mensaje", url: "/menu", destinatarios: "todos" };

const SECRETO = "secreto-solo-para-pruebas";
const pedidoCumples = (autorizacion, query = "") =>
  new Request(`http://localhost/api/cron/cumples${query}`, {
    headers: autorizacion ? { authorization: autorizacion } : {},
  });

beforeEach(() => {
  vi.clearAllMocks();
  obtenerDivisiones.mockResolvedValue({ divisiones: [{ slug: "primera-d" }, { slug: "4ta-afa" }] });
  vi.stubEnv("CRON_SECRET", SECRETO);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/calendario", () => {
  const pedido = (query = "") => new Request(`http://localhost/api/calendario${query}`);

  test("sin sesión responde 401 y no lee datos", async () => {
    sinSesion();
    const respuesta = await getCalendario(pedido("?year=2026&month=9"));
    expect(respuesta.status).toBe(401);
    expect(obtenerEventosDelMes).not.toHaveBeenCalled();
  });

  test("con sesión devuelve los eventos del mes pedido", async () => {
    const cliente = conSesion();
    obtenerEventosDelMes.mockResolvedValue([{ tipo: "partido" }]);
    const respuesta = await getCalendario(pedido("?year=2026&month=9"));
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ year: 2026, month: 9, eventos: [{ tipo: "partido" }] });
    expect(obtenerEventosDelMes).toHaveBeenCalledWith(cliente, 2026, 9, { verPartidos: true });
  });

  test("quien no mira Primera D no recibe los partidos de Hacoaj", async () => {
    const cliente = conSesion();
    obtenerDivisiones.mockResolvedValue({ divisiones: [{ slug: "4ta-afa" }] });
    obtenerEventosDelMes.mockResolvedValue([]);
    await getCalendario(pedido("?year=2026&month=9"));
    expect(obtenerEventosDelMes).toHaveBeenCalledWith(cliente, 2026, 9, { verPartidos: false });
  });

  test("sin mes usa el actual", async () => {
    conSesion();
    obtenerEventosDelMes.mockResolvedValue([]);
    const datos = await (await getCalendario(pedido())).json();
    const hoy = new Date();
    expect(datos).toMatchObject({ year: hoy.getFullYear(), month: hoy.getMonth() + 1 });
  });
});

describe("POST /api/push/enviar", () => {
  test("sin sesión responde 401 y no envía", async () => {
    sinSesion();
    const respuesta = await postPush(pedidoPush(AVISO));
    expect(respuesta.status).toBe(401);
    expect(enviarPush).not.toHaveBeenCalled();
  });

  test("un aviso inválido responde 400 y no envía", async () => {
    conSesion();
    const respuesta = await postPush(pedidoPush({ ...AVISO, url: "https://sitio-falso.example" }));
    expect(respuesta.status).toBe(400);
    expect(enviarPush).not.toHaveBeenCalled();
  });

  test("un cuerpo que no es JSON responde 400", async () => {
    conSesion();
    const respuesta = await postPush(new Request("http://localhost/api/push/enviar", { method: "POST", body: "{roto" }));
    expect(respuesta.status).toBe(400);
  });

  test("si la base rechaza el rol, responde 403", async () => {
    conSesion();
    enviarPush.mockResolvedValue({ ok: false, estado: 403, error: "Solo el cuerpo técnico" });
    const respuesta = await postPush(pedidoPush(AVISO));
    expect(respuesta.status).toBe(403);
    expect(await respuesta.json()).toEqual({ error: "Solo el cuerpo técnico" });
  });

  test("con todo correcto envía y devuelve el resultado", async () => {
    const cliente = conSesion();
    enviarPush.mockResolvedValue({ ok: true, enviados: 3, fallidos: 0, vencidas: 0, sinAviso: 1 });
    const respuesta = await postPush(pedidoPush(AVISO));
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ enviados: 3, fallidos: 0, vencidas: 0, sinAviso: 1 });
    expect(enviarPush).toHaveBeenCalledWith(cliente, { titulo: "Hola", mensaje: "Mensaje", url: "/menu", perfilIds: null });
  });
});

describe("GET /api/cron/cumples", () => {
  test.each([
    ["sin encabezado", undefined],
    ["con un secreto incorrecto", "Bearer secreto-falso"],
    ["con el secreto sin Bearer", SECRETO],
  ])("%s responde 401 y no hace nada", async (_, autorizacion) => {
    const respuesta = await getCumples(pedidoCumples(autorizacion));
    expect(respuesta.status).toBe(401);
    expect(rpcConSecreto).not.toHaveBeenCalled();
  });

  test("si la variable no está configurada, rechaza a todos", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const respuesta = await getCumples(pedidoCumples("Bearer "));
    expect(respuesta.status).toBe(401);
  });

  test("no repite el aviso si ya salió hoy", async () => {
    rpcConSecreto.mockResolvedValue({ ya_hecho: true, fecha: "2026-11-23" });
    const datos = await (await getCumples(pedidoCumples(`Bearer ${SECRETO}`))).json();
    expect(datos.estado).toBe("ya_hecho");
    expect(enviarADispositivos).not.toHaveBeenCalled();
  });

  test("en modo simulación no envía ni marca el día", async () => {
    rpcConSecreto.mockResolvedValue({ ya_hecho: false, fecha: "2026-11-23", cumpleaneros: [{ nombre: "Ana", destinos: [{}, {}] }] });
    const datos = await (await getCumples(pedidoCumples(`Bearer ${SECRETO}`, "?simular=1"))).json();
    expect(datos).toMatchObject({ estado: "simulacro", cumpleaneros: ["Ana"], dispositivos: 2 });
    expect(enviarADispositivos).not.toHaveBeenCalled();
    expect(rpcConSecreto).toHaveBeenCalledTimes(1);
  });

  test("avisa por cada cumpleañero y marca el día como hecho", async () => {
    rpcConSecreto.mockResolvedValueOnce({ ya_hecho: false, fecha: "2026-11-23", cumpleaneros: [
        { nombre: "Ana", destinos: [{}] },
        { nombre: "Beto", destinos: [{}] },
        { nombre: "Sin compañeros", destinos: [] },
      ],
    });
    rpcConSecreto.mockResolvedValue(null);
    enviarADispositivos.mockResolvedValue({ enviados: 1, vencidos: [] });
    const datos = await (await getCumples(pedidoCumples(`Bearer ${SECRETO}`))).json();
    expect(datos).toMatchObject({ estado: "ok", enviados: 2 });
    expect(enviarADispositivos).toHaveBeenCalledTimes(2);
    expect(rpcConSecreto).toHaveBeenLastCalledWith("tareas_marcar_hecha", { p_tarea: "cumples" });
  });

  test("si falla, responde 500 y no marca el día", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpcConSecreto.mockResolvedValueOnce({ ya_hecho: false, fecha: "2026-11-23", cumpleaneros: [{ nombre: "Ana", destinos: [{}] }] });
    enviarADispositivos.mockRejectedValue(new Error("sin conexión"));
    const respuesta = await getCumples(pedidoCumples(`Bearer ${SECRETO}`));
    expect(respuesta.status).toBe(500);
    expect(rpcConSecreto).not.toHaveBeenCalledWith("tareas_marcar_hecha", expect.anything());
  });
});
