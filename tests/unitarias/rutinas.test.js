import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RUTINAS, SECCIONES_RUTINAS, direccionPdf } from "@/lib/rutinas";

describe("rutinas", () => {
  it("cada plan apunta a un PDF que existe en public/rutinas", () => {
    for (const plan of RUTINAS) {
      expect(existsSync(new URL(`../../public/rutinas/${plan.archivo}`, import.meta.url)), plan.archivo).toBe(true);
    }
  });

  it("no hay dos planes con el mismo archivo y ninguna sección está vacía", () => {
    const archivos = RUTINAS.map((plan) => plan.archivo);
    expect(new Set(archivos).size).toBe(archivos.length);
    for (const seccion of SECCIONES_RUTINAS) expect(seccion.planes.length).toBeGreaterThan(0);
  });

  it("incluye la sección Post temporada", () => {
    expect(SECCIONES_RUTINAS.map((s) => s.titulo)).toContain("Post temporada");
  });

  it("arma la dirección con los espacios codificados", () => {
    expect(direccionPdf("PLAN AEROBICO.pdf")).toBe("/rutinas/PLAN%20AEROBICO.pdf");
  });
});
