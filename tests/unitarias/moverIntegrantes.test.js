import { describe, expect, test, vi } from "vitest";
import { agregarADivision, sacarDeDivision } from "@/lib/data/moverIntegrantes";

const cliente = (error = null) => ({ rpc: vi.fn(async () => ({ data: null, error })) });

describe("mover integrantes de división", () => {
  test("manda a la base la persona, la división y la fecha (vacía = hoy)", async () => {
    const supabase = cliente();
    expect(await agregarADivision(supabase, { perfilId: "p1", divisionId: "d1", desde: "2027-07-01" })).toEqual({ ok: true });
    expect(supabase.rpc).toHaveBeenCalledWith("division_agregar", { p_perfil: "p1", p_division: "d1", p_desde: "2027-07-01" });

    await sacarDeDivision(supabase, { perfilId: "p1", divisionId: "d1", hasta: "" });
    expect(supabase.rpc).toHaveBeenLastCalledWith("division_sacar", { p_perfil: "p1", p_division: "d1", p_hasta: null });
  });

  test("muestra los mensajes de la base (permiso, dato inválido, ya existe)", async () => {
    const r = await agregarADivision(cliente({ code: "23505", message: "Ya está en esa división" }), {
      perfilId: "p1",
      divisionId: "d1",
    });
    expect(r).toEqual({ ok: false, error: "Ya está en esa división" });
  });

  test("ante otros errores no muestra detalles técnicos", async () => {
    const r = await sacarDeDivision(cliente({ code: "08006", message: "connection failure" }), { perfilId: "p1", divisionId: "d1" });
    expect(r.ok).toBe(false);
    expect(r.error).not.toContain("connection");
  });
});
