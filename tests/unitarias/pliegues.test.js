import { describe, expect, test } from "vitest";
import {
  colorBarraPliegues,
  estadoPliegues,
  estadoPlieguesTabla,
  textoDiferenciaPeso,
} from "@/lib/pliegues";

describe("semáforo de la sumatoria de 6 pliegues", () => {
  test.each([
    [0, "green"],
    [49.9, "green"],
    [50, "yellow"],
    [55, "yellow"],
    [60, "yellow"],
    [60.1, "red"],
    [85, "red"],
  ])("%s mm se muestra en %s", (sumatoria, tono) => {
    expect(estadoPliegues(sumatoria).tono).toBe(tono);
    expect(estadoPlieguesTabla(sumatoria).tono).toBe(tono);
  });

  test("usa los textos de cada estado", () => {
    expect(estadoPliegues(45).texto).toBe("✓ Bueno");
    expect(estadoPliegues(55).texto).toBe("Regular");
    expect(estadoPliegues(65).texto).toBe("Alto");
    expect(estadoPlieguesTabla(45).texto).toBe("Bueno");
  });

  test("acepta números escritos con coma", () => {
    expect(estadoPliegues("49,5").tono).toBe("green");
  });

  test.each([null, undefined, "", "sin dato"])("un valor vacío (%s) no rompe la pantalla", (vacio) => {
    expect(estadoPliegues(vacio).texto).toBe("Sin objetivo");
    expect(estadoPlieguesTabla(vacio).texto).toBe("Sin dato");
    expect(colorBarraPliegues(vacio)).toBe("#94a3b8");
  });

  test("la barra del gráfico usa el mismo corte que el semáforo", () => {
    expect(colorBarraPliegues(49.9)).toBe("#10b981");
    expect(colorBarraPliegues(60)).toBe("#f59e0b");
    expect(colorBarraPliegues(60.1)).toBe("#ef4444");
  });
});

describe("diferencia con el peso ideal", () => {
  test("avisa cuánto falta aumentar", () => {
    expect(textoDiferenciaPeso(70, 75)).toBe("Falta aumentar 5.0 kg para llegar al peso ideal.");
  });

  test("avisa cuánto falta bajar", () => {
    expect(textoDiferenciaPeso(82.5, 80)).toBe("Falta bajar 2.5 kg para llegar al peso ideal.");
  });

  test("menos de medio kilo cuenta como estar cerca", () => {
    expect(textoDiferenciaPeso(75.4, 75)).toBe("Estás muy cerca de tu peso ideal.");
    expect(textoDiferenciaPeso(74.6, 75)).toBe("Estás muy cerca de tu peso ideal.");
  });

  test("sin alguno de los dos pesos no muestra nada", () => {
    expect(textoDiferenciaPeso(null, 75)).toBe("");
    expect(textoDiferenciaPeso(75, "")).toBe("");
  });
});
