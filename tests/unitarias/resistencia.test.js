import { describe, expect, test } from "vitest";
import { clasificar, distancia, leerResultado, pasadaAnterior, referenciaDe, zonasEnMetros } from "@/lib/resistencia";
import { MENU_JUGADOR } from "@/lib/menus";

describe("Yo-Yo de recuperación intermitente nivel 1", () => {
  test("lee nivel y pasada (no es un decimal)", () => {
    expect(leerResultado("18.5")).toEqual({ nivel: 18, pasada: 5 });
    expect(leerResultado("17")).toEqual({ nivel: 17, pasada: 0 });
    expect(leerResultado("abc")).toBeNull();
  });

  test("distancia según la tabla del test (pasadas de 40 m)", () => {
    expect(distancia("5.1")).toBe(40);
    expect(distancia("13.4")).toBe(440);
    expect(distancia("14.1")).toBe(480);
    expect(distancia("16.8")).toBe(1400);
    expect(distancia("17.1")).toBe(1440);
    expect(distancia("18.7")).toBe(2000);
    expect(distancia("21.5")).toBe(2880);
    expect(distancia("4.1")).toBeNull();
  });

  test("los resultados con pasadas que no existen se cuentan igual", () => {
    expect(distancia("16.9")).toBe(distancia("17.1"));
    expect(distancia("17.0")).toBe(distancia("16.8"));
  });

  test("pasada anterior, para mostrar los rangos", () => {
    expect(pasadaAnterior("19.6")).toBe("19.5");
    expect(pasadaAnterior("17.1")).toBe("16.8");
    expect(pasadaAnterior("14.1")).toBe("13.4");
  });
});

describe("referencia por posición", () => {
  test("semáforo según la posición", () => {
    expect(clasificar("18.4", "Volante").texto).toBe("Insuficiente");
    expect(clasificar("18.5", "Volante").texto).toBe("Aceptable");
    expect(clasificar("19.5", "Volante").texto).toBe("Aceptable");
    expect(clasificar("19.6", "Volante").texto).toBe("Muy bueno");
    expect(clasificar("18.6", "Central").texto).toBe("Muy bueno");
    expect(clasificar("17.6", "Delantero").texto).toBe("Insuficiente");
    expect(clasificar("19.4", "Lateral").tono).toBe("green");
  });

  test("Arqueros: 17.4 es Aceptable y Muy bueno empieza en 17.5", () => {
    expect(clasificar("17.4", "Arquero").texto).toBe("Aceptable");
    expect(clasificar("17.5", "Arquero").texto).toBe("Muy bueno");
    expect(clasificar("16.2", "Arquero").texto).toBe("Insuficiente");
  });

  test("sin posición no hay semáforo", () => {
    expect(clasificar("18.5", "")).toBeNull();
    expect(clasificar("18.5", null)).toBeNull();
    expect(referenciaDe("Mediocampista")).toBeNull();
    expect(zonasEnMetros(null)).toBeNull();
  });
});

describe("menú del jugador", () => {
  test("Mi resistencia está activa en Evaluaciones físicas y ya no en Próximamente", () => {
    const evaluaciones = MENU_JUGADOR.find((s) => s.seccion === "Evaluaciones físicas");
    const proximamente = MENU_JUGADOR.find((s) => s.seccion === "Próximamente");
    expect(evaluaciones.items.find((i) => i.id === "resistencia")).toMatchObject({ href: "/resistencia", disponible: true });
    expect(proximamente.items.map((i) => i.id)).toEqual(["velocidad"]);
  });
});
