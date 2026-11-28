import { describe, expect, test } from "vitest";
import {
  DESTINOS,
  LARGO_MAXIMO_MENSAJE,
  LARGO_MAXIMO_TITULO,
  PLANTILLAS,
  URLS_PERMITIDAS,
  validarNotificacion,
} from "@/lib/notificaciones";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";

const aviso = (cambios = {}) => ({
  titulo: "Nueva medición",
  mensaje: "Ya están tus resultados",
  url: "/fuerza",
  destinatarios: "todos",
  ...cambios,
});

describe("validación de notificaciones", () => {
  test("acepta un aviso para todos", () => {
    expect(validarNotificacion(aviso({ titulo: "  Hola  " }))).toEqual({
      ok: true,
      datos: { titulo: "Hola", mensaje: "Ya están tus resultados", url: "/fuerza", perfilIds: null },
    });
  });

  test("acepta jugadores elegidos y quita los repetidos", () => {
    const { datos } = validarNotificacion(aviso({ destinatarios: [ID_A, ID_B, ID_A] }));
    expect(datos.perfilIds).toEqual([ID_A, ID_B]);
  });

  test.each([
    ["título vacío", { titulo: "   " }],
    ["mensaje vacío", { mensaje: "" }],
    ["título demasiado largo", { titulo: "a".repeat(LARGO_MAXIMO_TITULO + 1) }],
    ["mensaje demasiado largo", { mensaje: "a".repeat(LARGO_MAXIMO_MENSAJE + 1) }],
    ["pantalla que no existe", { url: "/panel/jugadores" }],
    ["dirección externa", { url: "https://sitio-falso.example" }],
    ["sin destinatarios", { destinatarios: [] }],
    ["destinatarios con otro formato", { destinatarios: "algunos" }],
    ["id que no es válido", { destinatarios: ["no-es-un-id"] }],
    ["demasiados destinatarios", { destinatarios: Array(201).fill(ID_A) }],
  ])("rechaza: %s", (_, cambios) => {
    const resultado = validarNotificacion(aviso(cambios));
    expect(resultado.ok).toBe(false);
    expect(resultado.error).toBeTruthy();
  });

  test("acepta los largos máximos justos", () => {
    const resultado = validarNotificacion(
      aviso({ titulo: "a".repeat(LARGO_MAXIMO_TITULO), mensaje: "b".repeat(LARGO_MAXIMO_MENSAJE) }),
    );
    expect(resultado.ok).toBe(true);
  });
});

describe("datos fijos de las notificaciones", () => {
  test("cada destino está entre las pantallas permitidas", () => {
    expect(URLS_PERMITIDAS).toEqual(DESTINOS.map((d) => d.url));
  });

  test.each(PLANTILLAS.map((p) => [p.nombre, p]))("la plantilla %s es válida", (_, plantilla) => {
    expect(validarNotificacion({ ...plantilla, destinatarios: "todos" }).ok).toBe(true);
  });
});
