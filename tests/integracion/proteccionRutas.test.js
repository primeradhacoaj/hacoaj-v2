import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createServerClient } from "@supabase/ssr";
import { updateSession } from "@/lib/supabase/proxy";

vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));

const conClaims = (claims) =>
  createServerClient.mockReturnValue({ auth: { getClaims: async () => ({ data: claims ? { claims } : null }) } });

const pedir = (ruta) => updateSession(new NextRequest(`http://localhost${ruta}`));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54399");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "clave-de-prueba");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sin sesión", () => {
  beforeEach(() => conClaims(null));

  test.each(["/panel", "/panel/jugadores", "/panel/analytics", "/menu", "/fuerza/ultimo", "/encuestas/wellness"])(
    "%s manda a /login",
    async (ruta) => {
      const respuesta = await pedir(ruta);
      expect(respuesta.status).toBe(307);
      expect(new URL(respuesta.headers.get("location")).pathname).toBe("/login");
    },
  );

  test("la redirección no arrastra los parámetros de la dirección", async () => {
    const respuesta = await pedir("/panel/jugadores?id=123");
    expect(new URL(respuesta.headers.get("location")).search).toBe("");
  });

  test.each(["/", "/login", "/api/calendario"])("%s queda abierta", async (ruta) => {
    const respuesta = await pedir(ruta);
    expect(respuesta.headers.get("location")).toBeNull();
    expect(respuesta.status).toBe(200);
  });
});

describe("con sesión", () => {
  beforeEach(() => conClaims({ sub: "usuario-1" }));

  test.each(["/panel", "/menu", "/fuerza/ultimo"])("%s deja pasar", async (ruta) => {
    const respuesta = await pedir(ruta);
    expect(respuesta.headers.get("location")).toBeNull();
    expect(respuesta.status).toBe(200);
  });
});
