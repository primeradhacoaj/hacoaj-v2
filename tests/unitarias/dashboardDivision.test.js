import { describe, expect, test } from "vitest";
import { obtenerJugadoresConHistorial } from "@/lib/data/plantel";

// Datos del Dashboard de análisis según la división, con un Supabase simulado (no toca ninguna base).
//   Ana: en Primera D desde siempre.
//   Benja: estuvo en Primera hasta 2026-06-01 y desde entonces está en 4ta.
//   Ciro: solo en 4ta.
//   Dani: estuvo en 4ta durante 2025 y ya no está en ningún plantel.
const PERFILES = [
  { id: "ana", nombre: "Ana", rol: "jugador", estado: "activo", usuario: "ana" },
  { id: "benja", nombre: "Benja", rol: "jugador", estado: "activo", usuario: "benja" },
  { id: "ciro", nombre: "Ciro", rol: "jugador", estado: "activo", usuario: null },
  { id: "dani", nombre: "Dani", rol: "jugador", estado: "inactivo", usuario: null },
  { id: "prueba", nombre: "Primera Hacoaj", rol: "jugador", estado: "activo", usuario: "hacoaj" },
].map((p) => ({ auth_user_id: null, posicion: "Volante", pierna_habil: null, altura: null, fecha_nacimiento: null, foto_path: null, ...p }));

const PERIODOS = {
  primera: [
    { id: 1, perfil_id: "ana", desde: "2024-01-01", hasta: null },
    { id: 2, perfil_id: "benja", desde: "2024-01-01", hasta: "2026-06-01" },
  ],
  cuarta: [
    { id: 3, perfil_id: "benja", desde: "2026-06-01", hasta: null },
    { id: 4, perfil_id: "ciro", desde: "2026-01-01", hasta: null },
    { id: 5, perfil_id: "dani", desde: "2025-01-01", hasta: "2026-01-01" },
  ],
};

const test_ = (perfil, tipo, fecha, rm) => ({
  perfil_id: perfil,
  tipo,
  fecha_test: fecha,
  peso: 70,
  carga_externa: 50,
  vmp: 1,
  rm_estimado: rm,
  f_relativa: rm / 70,
  comentario: null,
  perfiles: { nombre: PERFILES.find((p) => p.id === perfil).nombre },
});

const FUERZA = [
  test_("ana", "sentadilla", "2026-03-01", 100),
  test_("benja", "sentadilla", "2026-03-01", 90), // de cuando estaba en Primera
  test_("benja", "sentadilla", "2026-08-01", 95), // de cuando ya estaba en 4ta
  test_("ciro", "sentadilla", "2026-08-01", 80),
  test_("dani", "sentadilla", "2025-06-01", 85), // de cuando estaba en 4ta
  test_("dani", "sentadilla", "2026-08-01", 88), // de cuando ya se había ido
  test_("prueba", "sentadilla", "2026-08-01", 999),
];

const YOYO = [
  { id: 1, perfil_id: "benja", fecha: "2026-03-01", resultado: "17.1", comentario: null, perfiles: { nombre: "Benja", posicion: "Volante" } }, // de Primera
  { id: 2, perfil_id: "benja", fecha: "2026-10-19", resultado: "18.5", comentario: null, perfiles: { nombre: "Benja", posicion: "Volante" } }, // de 4ta
];

// Consulta encadenable: ignora los filtros salvo el de división (lo único que la función necesita filtrar acá).
function clienteFalso() {
  const consulta = (tabla) => {
    const filtros = {};
    const filas = () => {
      if (tabla === "perfiles") return PERFILES;
      if (tabla === "fuerza_tests") return FUERZA;
      if (tabla === "resistencia_tests") return YOYO;
      if (tabla === "division_integrantes") return PERIODOS[filtros.division_id] ?? [];
      return [];
    };
    const q = {
      select: () => q,
      order: () => q,
      is: () => q,
      eq: (campo, valor) => {
        filtros[campo] = valor;
        return q;
      },
      range: async (desde) => ({ data: desde === 0 ? filas() : [], error: null }),
      maybeSingle: async () => ({ data: { rol: "administrador" }, error: null }),
    };
    return q;
  };
  return {
    auth: { getUser: async () => ({ data: { user: { id: "admin" } } }) },
    from: consulta,
    storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: "" } }) }) },
  };
}

const nombres = (lista) => lista.map((j) => j.nombre).sort();
const rms = (jugador) => jugador.fuerzaSent.map((t) => t.rm);

describe("dashboard por división", () => {
  test("Primera D: los jugadores de hoy, y en la tendencia los que se fueron con sus tests de cuando estaban", async () => {
    const { jugadores, regresionExtra } = await obtenerJugadoresConHistorial(clienteFalso(), { id: "primera", esPrimera: true });
    expect(nombres(jugadores)).toEqual(["Ana"]);
    expect(nombres(regresionExtra)).toEqual(["Benja"]);
    expect(rms(regresionExtra[0])).toEqual([90]); // el test de 4ta no entra en Primera
  });

  test("4ta: los de hoy con sus tests de cuando están en 4ta, y en la tendencia los que estuvieron (igual que Primera)", async () => {
    const { jugadores, regresionExtra } = await obtenerJugadoresConHistorial(clienteFalso(), { id: "cuarta", esPrimera: false });
    expect(nombres(jugadores)).toEqual(["Benja", "Ciro"]);
    expect(rms(jugadores.find((j) => j.nombre === "Benja"))).toEqual([95]);
    expect(nombres(regresionExtra)).toEqual(["Dani"]);
    expect(rms(regresionExtra[0])).toEqual([85]); // el test de después de irse no cuenta
  });

  test("la cuenta de prueba nunca entra", async () => {
    const { jugadores, regresionExtra } = await obtenerJugadoresConHistorial(clienteFalso(), { id: "primera", esPrimera: true });
    expect([...nombres(jugadores), ...nombres(regresionExtra)]).not.toContain("Primera Hacoaj");
  });

  test("los Yo-Yo también cuentan solo si se hicieron mientras estaba en la división", async () => {
    const { jugadores } = await obtenerJugadoresConHistorial(clienteFalso(), { id: "cuarta", esPrimera: false });
    const benja = jugadores.find((j) => j.nombre === "Benja");
    expect(benja.yoyo.map((t) => [t.fecha, t.resultado, t.metros])).toEqual([["19/10/2026", "18.5", 1920]]);
  });
});
