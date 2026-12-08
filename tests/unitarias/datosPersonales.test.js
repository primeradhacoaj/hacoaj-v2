import { describe, expect, test } from "vitest";
import { PIERNAS, POSICIONES, datosFaltantes, fechaMaxima, validarDatosPersonales } from "@/lib/datosPersonales";

// Formulario "Completá tus datos" del jugador (src/lib/datosPersonales.js).

const HOY = new Date(2026, 11, 8); // 08/12/2026

describe("qué datos faltan", () => {
  test("detecta cada dato vacío", () => {
    expect(datosFaltantes({ fechaNacimiento: null, posicion: "", piernaHabil: null })).toEqual([
      "fechaNacimiento",
      "posicion",
      "piernaHabil",
    ]);
    expect(datosFaltantes({ fechaNacimiento: "2008-04-15", posicion: "Volante", piernaHabil: "Derecha" })).toEqual([]);
  });

  test("el año 1900 (desconocido) cuenta como faltante", () => {
    expect(datosFaltantes({ fechaNacimiento: "1900-03-01", posicion: "Volante", piernaHabil: "Derecha" })).toEqual([
      "fechaNacimiento",
    ]);
  });
});

describe("opciones del formulario (decididas por el usuario)", () => {
  test("posiciones: las cinco de la app", () => {
    expect(POSICIONES).toEqual(["Arquero", "Central", "Lateral", "Volante", "Delantero"]);
  });

  test("pierna hábil: sin Ambidiestro", () => {
    expect(PIERNAS).toEqual(["Derecha", "Izquierda"]);
  });
});

describe("validación", () => {
  const todos = ["fechaNacimiento", "posicion", "piernaHabil"];

  test("con todo bien completado pasa", () => {
    expect(validarDatosPersonales({ fechaNacimiento: "2009-05-20", posicion: "Central", piernaHabil: "Izquierda" }, todos, HOY)).toEqual({
      ok: true,
    });
  });

  test("marca cada dato que falta", () => {
    const r = validarDatosPersonales({ fechaNacimiento: "", posicion: "", piernaHabil: "" }, todos, HOY);
    expect(Object.keys(r.errores)).toEqual(todos);
  });

  test("no acepta Ambidiestro ni posiciones fuera de la lista", () => {
    const r = validarDatosPersonales({ fechaNacimiento: "2009-05-20", posicion: "Mediocampista", piernaHabil: "Ambidiestro" }, todos, HOY);
    expect(r.errores).toEqual({ posicion: "Elegí una posición", piernaHabil: "Elegí tu pierna hábil" });
  });

  test("fecha: ni antes de 1950 ni de alguien con menos de 8 años", () => {
    expect(fechaMaxima(HOY)).toBe("2018-12-08");
    expect(validarDatosPersonales({ fechaNacimiento: "1949-12-31" }, ["fechaNacimiento"], HOY).ok).toBe(false);
    expect(validarDatosPersonales({ fechaNacimiento: "2018-12-09" }, ["fechaNacimiento"], HOY).ok).toBe(false);
    expect(validarDatosPersonales({ fechaNacimiento: "2018-12-08" }, ["fechaNacimiento"], HOY).ok).toBe(true);
  });

  test("solo valida lo que faltaba", () => {
    expect(validarDatosPersonales({ posicion: "Arquero" }, ["posicion"], HOY)).toEqual({ ok: true });
  });
});
