import { describe, expect, test } from "vitest";
import { juegaPromocional, menuJugadorPara, textoPlantel } from "@/lib/menus";

const PRIMERA = { slug: "primera-d", nombre: "Primera D" };
const CUARTA = { slug: "4ta-afa", nombre: "4ta AFA" };
const QUINTA = { slug: "5ta-afa", nombre: "5ta AFA" };
const PRUEBA = { slug: "prueba", nombre: "Prueba" };
const secciones = (divisiones) => menuJugadorPara(divisiones).map((s) => s.seccion);

describe("menú del jugador según su división", () => {
  test("un jugador de Primera D ve el Torneo", () => {
    expect(secciones([PRIMERA])).toContain("Torneo");
  });

  test("un juvenil no ve el Torneo, pero sí sus evaluaciones", () => {
    expect(secciones([CUARTA, QUINTA])).not.toContain("Torneo");
    expect(secciones([CUARTA])).toContain("Evaluaciones físicas");
  });

  test("quien está en Primera y en 4ta ve el Torneo", () => {
    expect(juegaPromocional([PRIMERA, CUARTA])).toBe(true);
  });

  test("la cuenta de prueba ve el Torneo (muestra cómo ve la app uno de Primera)", () => {
    expect(juegaPromocional([PRUEBA])).toBe(true);
  });

  test("sin divisiones no ve el Torneo", () => {
    expect(juegaPromocional([])).toBe(false);
    expect(juegaPromocional(undefined)).toBe(false);
  });
});

describe("texto del plantel en la tarjeta del jugador", () => {
  test("muestra sus divisiones", () => {
    expect(textoPlantel([PRIMERA])).toBe("Plantel Primera D");
    expect(textoPlantel([CUARTA, QUINTA])).toBe("Plantel 4ta AFA · 5ta AFA");
  });

  test("la cuenta de prueba ve Primera D; quien no tiene división, el nombre de la app", () => {
    expect(textoPlantel([PRUEBA])).toBe("Plantel Primera D");
    expect(textoPlantel([])).toBe("Hacoaj Fútbol");
  });
});
