import { describe, expect, test } from "vitest";
import {
  ESCALAS_WELLNESS,
  TODAS_LAS_ZONAS,
  fechaParaGuardar,
  filtrarZonas,
  validarGolpe,
} from "@/lib/encuestas";

const golpe = (cambios = {}) => ({
  tipo: "Golpe/contusión",
  tipoOtro: "",
  zona: "Rodilla",
  zonaOtro: "",
  lado: "Derecho",
  comentario: "",
  ...cambios,
});

describe("golpes y molestias del post partido", () => {
  test("acepta un golpe completo", () => {
    expect(validarGolpe(golpe({ comentario: "  duele al correr  " }))).toEqual({
      golpe: {
        tipo_golpe: "Golpe/contusión",
        ubicacion_golpe: "Rodilla",
        lado_golpe: "Derecho",
        comentario_lesion: "duele al correr",
      },
    });
  });

  test("exige el tipo", () => {
    expect(validarGolpe(golpe({ tipo: "" }))).toEqual({ error: "tipo" });
  });

  test("exige la zona", () => {
    expect(validarGolpe(golpe({ zona: "" }))).toEqual({ error: "zona" });
  });

  test("exige el lado en las zonas que vienen de a pares", () => {
    expect(validarGolpe(golpe({ zona: "Tobillo", lado: "" }))).toEqual({ error: "lado" });
  });

  test("no pide lado en las zonas centrales", () => {
    const { golpe: resultado } = validarGolpe(golpe({ zona: "Lumbar", lado: "" }));
    expect(resultado.ubicacion_golpe).toBe("Lumbar");
    expect(resultado.lado_golpe).toBe("");
  });

  test("con tipo Otro exige describirlo y no lleva zona ni lado", () => {
    expect(validarGolpe(golpe({ tipo: "Otro", tipoOtro: "   " }))).toEqual({ error: "tipo" });
    const { golpe: resultado } = validarGolpe(golpe({ tipo: "Otro", tipoOtro: " Calambre " }));
    expect(resultado).toMatchObject({ tipo_golpe: "Calambre", ubicacion_golpe: "", lado_golpe: "" });
  });

  test("con zona Otro exige escribirla", () => {
    expect(validarGolpe(golpe({ zona: "Otro", zonaOtro: " " }))).toEqual({ error: "zona" });
    const { golpe: resultado } = validarGolpe(golpe({ zona: "Otro", zonaOtro: " Costilla ", lado: "" }));
    expect(resultado.ubicacion_golpe).toBe("Costilla");
    expect(resultado.lado_golpe).toBe("");
  });
});

describe("buscador de zonas", () => {
  test("encuentra sin importar tildes ni mayúsculas", () => {
    expect(filtrarZonas("CUADRI")).toContain("Cuádriceps");
    expect(filtrarZonas("glu")).toContain("Glúteo");
  });

  test("sin texto muestra todas más Otro", () => {
    expect(filtrarZonas("")).toEqual([...TODAS_LAS_ZONAS, "Otro"]);
  });

  test("no devuelve zonas que no coinciden", () => {
    expect(filtrarZonas("zzz")).toEqual([]);
  });
});

describe("wellness", () => {
  test("tiene las cuatro escalas de la encuesta", () => {
    expect(ESCALAS_WELLNESS.map((e) => e.nombre)).toEqual(["sueno", "estres", "fatiga", "dolor"]);
  });

  test.each(ESCALAS_WELLNESS.map((e) => [e.nombre, e]))("%s describe los valores del 1 al 10", (_, escala) => {
    expect(escala.textos).toHaveLength(11);
    expect(escala.textos.slice(1).every(Boolean)).toBe(true);
  });
});

test("la fecha del formulario se guarda como dd/mm/aaaa", () => {
  expect(fechaParaGuardar("2026-08-15")).toBe("15/08/2026");
});
