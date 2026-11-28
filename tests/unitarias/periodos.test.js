import { describe, expect, test } from "vitest";
import { actualesDe, agruparPeriodos, diaArgentina, enPeriodo, filtroDeDivision } from "@/lib/periodos";
import { menuTecnicoParaRol } from "@/lib/menus";

// Caso Benjamin: Primera D y 4ta desde 2026-01-01 hasta 2027-01-01, seis meses afuera, vuelve solo a Primera.
const primera = agruparPeriodos([
  { perfil_id: "benja", desde: "2026-01-01", hasta: "2027-01-01" },
  { perfil_id: "benja", desde: "2027-07-01", hasta: null },
  { perfil_id: "ex", desde: "2024-01-01", hasta: "2025-06-01" },
  { perfil_id: "actual", desde: "2024-01-01", hasta: null },
]);
const cuarta = agruparPeriodos([
  { perfil_id: "benja", desde: "2026-01-01", hasta: "2027-01-01" },
  { perfil_id: "juvenil", desde: "2026-03-01", hasta: null },
]);

describe("períodos", () => {
  test("incluye el día de ingreso y no el de salida", () => {
    const periodo = { desde: "2026-01-01", hasta: "2027-01-01" };
    expect(enPeriodo("2026-01-01", periodo)).toBe(true);
    expect(enPeriodo("2026-12-31", periodo)).toBe(true);
    expect(enPeriodo("2027-01-01", periodo)).toBe(false);
    expect(enPeriodo("2025-12-31", periodo)).toBe(false);
    expect(enPeriodo("2030-01-01", { desde: "2026-01-01", hasta: null })).toBe(true);
  });

  test("los actuales son los que tienen un período abierto", () => {
    expect([...actualesDe(primera)].sort()).toEqual(["actual", "benja"]);
    expect([...actualesDe(cuarta)]).toEqual(["juvenil"]);
  });

  test("el día en Argentina, no en UTC", () => {
    expect(diaArgentina("2026-03-02T01:30:00Z")).toBe("2026-03-01");
  });
});

describe("qué registros cuentan en cada división", () => {
  test("Primera D: todos los que estuvieron, solo los registros de cuando estaban", () => {
    const cuenta = filtroDeDivision(primera);
    expect(cuenta("ex", "2025-03-01")).toBe(true); // ya no está, pero suma a la tendencia
    expect(cuenta("ex", "2025-07-01")).toBe(false); // después de irse
    expect(cuenta("benja", "2026-05-01")).toBe(true);
    expect(cuenta("benja", "2027-03-01")).toBe(false); // de viaje
    expect(cuenta("benja", "2027-08-01")).toBe(true); // volvió
    expect(cuenta("juvenil", "2026-05-01")).toBe(false); // nunca estuvo en Primera
  });

  test("juveniles: solo los que están hoy", () => {
    const cuenta = filtroDeDivision(cuarta, { soloActuales: true });
    expect(cuenta("juvenil", "2026-05-01")).toBe(true);
    expect(cuenta("juvenil", "2026-02-01")).toBe(false); // antes de entrar a 4ta
    expect(cuenta("benja", "2026-05-01")).toBe(false); // ya no está en 4ta
  });

  test("sin fecha no cuenta", () => {
    expect(filtroDeDivision(primera)("actual", null)).toBe(false);
  });
});

describe("menú del panel según la división", () => {
  const ids = (secciones) => secciones.flatMap((s) => s.items.map((i) => i.id));

  test("con Primera D aparece el Torneo y, para el administrador, Cargar partido", () => {
    const menu = ids(menuTecnicoParaRol("administrador", { esPrimera: true }));
    expect(menu).toEqual(expect.arrayContaining(["posiciones", "fixture", "partidos", "goleadores", "cargar-partido"]));
  });

  test("con una juvenil desaparece lo del Promocional", () => {
    const menu = menuTecnicoParaRol("administrador", { esPrimera: false });
    expect(menu.map((s) => s.seccion)).not.toContain("Torneo");
    expect(ids(menu)).not.toContain("cargar-partido");
    expect(ids(menu)).toEqual(expect.arrayContaining(["jugadores", "encuestas", "cargar-datos", "calendario"]));
  });
});
