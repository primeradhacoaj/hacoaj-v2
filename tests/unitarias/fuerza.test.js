import { describe, expect, test } from "vitest";
import { estimarRm, fuerzaRelativa, vmpMaxima, vmpSuperaTabla } from "@/lib/estimacionRm";
import { aNumero, diferencia, estadoProgreso, formatear } from "@/lib/fuerza";
import { TIPOS, colorFuerzaRelativa } from "@/lib/historialFuerza";

describe("estimación del RM", () => {
  test.each([
    ["sentadilla", 1.0, 120, 200],
    ["sentadilla", 0.76, 150, 200],
    ["pecho", 0.78, 60, 100],
    ["pecho", 0.47, 80, 100],
  ])("%s con VMP %s y %s kg da %s kg", (tipo, vmp, carga, esperado) => {
    expect(estimarRm(tipo, vmp, carga)).toBeCloseTo(esperado, 5);
  });

  test("interpola entre dos filas de la tabla", () => {
    expect(estimarRm("sentadilla", 0.96, 100)).toBeCloseTo(160, 5);
  });

  test("cada ejercicio usa su propia columna", () => {
    expect(estimarRm("sentadilla", 0.78, 100)).not.toBeCloseTo(estimarRm("pecho", 0.78, 100), 1);
  });

  test("justo en el tope de la tabla usa el 40% del RM", () => {
    expect(estimarRm("sentadilla", 1.28, 40)).toBeCloseTo(100, 5);
    expect(estimarRm("pecho", 1.13, 40)).toBeCloseTo(100, 5);
  });

  // Decisión (2026-12-17): por encima de la tabla no hay RM (antes daba carga / 0,4, un RM inflado) y no se guarda.
  test("una velocidad mayor a la tabla no da RM", () => {
    expect(estimarRm("sentadilla", 2, 40)).toBe(0);
    expect(estimarRm("pecho", 1.35, 40)).toBe(0);
    expect(vmpSuperaTabla("pecho", 1.14)).toBe(true);
    expect(vmpSuperaTabla("pecho", 1.13)).toBe(false);
    expect(vmpSuperaTabla("sentadilla", 1.2)).toBe(false);
    expect(vmpMaxima("pecho")).toBe(1.13);
  });

  test("una velocidad menor a la tabla usa el 100% del RM", () => {
    expect(estimarRm("pecho", 0.05, 90)).toBeCloseTo(90, 5);
  });

  test("a más velocidad con la misma carga, mayor RM", () => {
    expect(estimarRm("sentadilla", 0.9, 100)).toBeGreaterThan(estimarRm("sentadilla", 0.6, 100));
  });

  test.each([
    [0, 100],
    [1, 0],
    [null, 100],
    [1, undefined],
    [-1, 100],
  ])("sin datos válidos (VMP %s, carga %s) devuelve 0", (vmp, carga) => {
    expect(estimarRm("sentadilla", vmp, carga)).toBe(0);
  });
});

describe("fuerza relativa", () => {
  test("es el RM dividido por el peso corporal", () => {
    expect(fuerzaRelativa(150, 75)).toBe(2);
  });

  test.each([
    [0, 75],
    [150, 0],
    [null, 75],
    [150, undefined],
  ])("sin datos (RM %s, peso %s) devuelve 0", (rm, peso) => {
    expect(fuerzaRelativa(rm, peso)).toBe(0);
  });
});

describe("objetivos de fuerza", () => {
  test("pecho es 1.3 y sentadilla 1.8", () => {
    expect(TIPOS.pecho.objetivo).toBe(1.3);
    expect(TIPOS.sentadilla.objetivo).toBe(1.8);
  });

  test.each([
    [1, "green"],
    [1.2, "green"],
    [0.99, "yellow"],
    [0.8, "yellow"],
    [0.79, "red"],
    [0, "red"],
  ])("estar al %s del objetivo se muestra en %s", (proporcion, tono) => {
    expect(estadoProgreso(proporcion).tono).toBe(tono);
  });

  test("llegar justo al objetivo cuenta como alcanzado", () => {
    expect(estadoProgreso(1.3 / TIPOS.pecho.objetivo).texto).toBe("✓ Objetivo alcanzado");
    expect(estadoProgreso(1.8 / TIPOS.sentadilla.objetivo).texto).toBe("✓ Objetivo alcanzado");
  });

  test("el gráfico usa los mismos cortes que el estado", () => {
    expect(colorFuerzaRelativa(1.3, 1.3)).toBe("#10b981");
    expect(colorFuerzaRelativa(1.1, 1.3)).toBe("#f59e0b");
    expect(colorFuerzaRelativa(0.9, 1.3)).toBe("#ef4444");
    expect(colorFuerzaRelativa(null, 1.3)).toBe("#94a3b8");
  });
});

describe("datos que llegan vacíos o como texto", () => {
  test.each([
    ["1,25", 1.25],
    ["1.25", 1.25],
    [2, 2],
    [0, 0],
    ["0", 0],
  ])("%s se convierte a %s", (valor, esperado) => {
    expect(aNumero(valor)).toBe(esperado);
  });

  test.each([null, undefined, "", "sin dato"])("%s no se convierte en número", (valor) => {
    expect(aNumero(valor)).toBeNull();
  });

  test("formatea con decimales fijos", () => {
    expect(formatear("1,256", 2)).toBe("1.26");
  });

  test("sin dato muestra el texto de vacío", () => {
    expect(formatear(null, 2)).toBe("--");
    expect(formatear("", 2, "Sin dato")).toBe("Sin dato");
  });
});

describe("diferencia contra el test anterior", () => {
  test("positiva si mejoró", () => {
    expect(diferencia(1.5, 1.25)).toBeCloseTo(0.25, 5);
  });

  test("negativa si bajó", () => {
    expect(diferencia("1,2", "1,5")).toBeCloseTo(-0.3, 5);
  });

  test("cero no se confunde con falta de dato", () => {
    expect(diferencia(0, 0)).toBe(0);
  });

  test("sin test anterior no hay diferencia", () => {
    expect(diferencia(1.5, null)).toBeNull();
    expect(diferencia("", 1.5)).toBeNull();
  });
});
