import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  anioDeNacimiento,
  cambiosFuerzaRelativa,
  conteoEstadosYoyo,
  delAnioActual,
  distribucionPorPosicion,
  evolucionPorFecha,
  fechaCortaADate,
  fechaDiaMes,
  medicionesVencidas,
  nombreCorto,
  promedioAnioActual,
  resumenYoyo,
  promedioPrimerRegistro,
  promedioUltimoRegistro,
  puntosPesoRm,
  regresionLineal,
  serieDePromedios,
  topPorFuerzaRelativa,
} from "@/lib/analisisPlantel";

// Cálculos del Dashboard de análisis (src/lib/analisisPlantel.js), con jugadores ficticios.
// Las reglas que decidió el usuario están marcadas con "Decisión:".

// Test de fuerza con lo mínimo que usan los cálculos (fecha "dd/mm/aaaa", como la arma plantel.js).
const t = (fecha, fRelativa, rm = null, peso = null) => ({ fecha, fRelativa, rm, peso });

const ANA = {
  nombre: "Ana Uno",
  posicion: "Volante",
  fuerzaSent: [t("01/03/2026", 1.5, 120, 80), t("01/06/2026", 1.7, 130, 76)],
};
const BETO = {
  nombre: "Beto Dos",
  posicion: "Central",
  fuerzaSent: [t("01/03/2026", 2.0, 160, 80), t("01/06/2026", 1.8, 150, 83)],
};
const CARLA = { nombre: "Carla Tres", posicion: "Volante", fuerzaSent: [t("15/04/2026", 1.2, 90, 75)] };
const SIN_DATOS = { nombre: "Dani Cuatro", posicion: "Arquero", fuerzaSent: [] };
const PLANTEL = [ANA, BETO, CARLA, SIN_DATOS];

describe("promedios del plantel", () => {
  test("último registro: promedia el más nuevo de cada uno e ignora a quien no tiene datos", () => {
    expect(promedioUltimoRegistro(PLANTEL, "fuerzaSent", "fRelativa")).toEqual({ promedio: (1.7 + 1.8 + 1.2) / 3, cantidad: 3 });
  });

  test("primer registro (baseline): promedia el más viejo de cada uno", () => {
    expect(promedioPrimerRegistro(PLANTEL, "fuerzaSent", "fRelativa")).toBeCloseTo((1.5 + 2.0 + 1.2) / 3);
  });

  test("valores vacíos o en 0 no cuentan (son datos faltantes, no un cero real)", () => {
    const conCero = [{ fuerzaSent: [t("01/03/2026", 0)] }, { fuerzaSent: [t("01/03/2026", null)] }];
    expect(promedioUltimoRegistro(conCero, "fuerzaSent", "fRelativa")).toEqual({ promedio: null, cantidad: 0 });
    expect(promedioPrimerRegistro(conCero, "fuerzaSent", "fRelativa")).toBeNull();
  });

  test("serie para el mini-gráfico: 1.er test de todos, 2.º test de todos…", () => {
    expect(serieDePromedios(PLANTEL, "fuerzaSent", "fRelativa")).toEqual([(1.5 + 2.0 + 1.2) / 3, (1.7 + 1.8) / 2]);
    expect(serieDePromedios([SIN_DATOS], "fuerzaSent", "fRelativa")).toEqual([]);
  });

  test("evolución por fecha: un punto por fecha, en orden cronológico", () => {
    expect(evolucionPorFecha(PLANTEL, "fuerzaSent", "fRelativa")).toEqual([
      { fecha: "01/03/2026", valor: 1.75, cantidad: 2 },
      { fecha: "15/04/2026", valor: 1.2, cantidad: 1 },
      { fecha: "01/06/2026", valor: 1.75, cantidad: 2 },
    ]);
  });
});

describe("rankings y alertas", () => {
  test("Decisión: el top se ordena por fuerza relativa del último test (no por RM)", () => {
    const top = topPorFuerzaRelativa(PLANTEL, "fuerzaSent");
    expect(top.map((j) => j.nombre)).toEqual(["Beto Dos", "Ana Uno", "Carla Tres"]);
    expect(top[0]).toMatchObject({ fRelativa: 1.8, rm: 150 });
  });

  test("el top respeta la cantidad pedida (5 por defecto)", () => {
    const muchos = Array.from({ length: 8 }, (_, i) => ({ nombre: `J${i}`, fuerzaSent: [t("01/03/2026", 1 + i / 10)] }));
    expect(topPorFuerzaRelativa(muchos, "fuerzaSent")).toHaveLength(5);
    expect(topPorFuerzaRelativa(muchos, "fuerzaSent", 2).map((j) => j.nombre)).toEqual(["J7", "J6"]);
  });

  test("mejoras y caídas: último test contra el anterior, solo con 2 o más tests", () => {
    const cambios = cambiosFuerzaRelativa(PLANTEL, "fuerzaSent");
    expect(cambios.map((c) => c.nombre)).toEqual(["Ana Uno", "Beto Dos"]); // Carla tiene un solo test
    expect(cambios[0].delta).toBeCloseTo(0.2);
    expect(cambios[1].delta).toBeCloseTo(-0.2);
  });

  test("distribución por posición", () => {
    expect(Object.fromEntries(distribucionPorPosicion(PLANTEL))).toEqual({ Volante: 2, Central: 1, Arquero: 1 });
  });
});

describe("Decisión: medición vencida = más de 2 meses sin medir (en todas las divisiones)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 30)); // 30/06/2026
  });
  afterEach(() => vi.useRealTimers());

  const jugador = (fechaSent, fechaPecho) => ({
    nombre: "X",
    fuerzaSent: fechaSent ? [t(fechaSent, 1.5)] : [],
    fuerzaPecho: fechaPecho ? [t(fechaPecho, 1.1)] : [],
  });

  test("medido hace menos de 2 meses en los dos ejercicios: sin alerta", () => {
    expect(medicionesVencidas([jugador("15/06/2026", "01/06/2026")])).toEqual([]);
  });

  test("más de 60 días en un ejercicio: alerta solo de ese", () => {
    const [alerta] = medicionesVencidas([jugador("15/06/2026", "01/04/2026")]);
    expect(alerta.detalle).toBe("Pecho (hace 90d)");
  });

  test("sin ningún test: alerta de los dos, como 'sin registro'", () => {
    const [alerta] = medicionesVencidas([jugador(null, null)]);
    expect(alerta.detalle).toBe("Sentadilla (sin registro) · Pecho (sin registro)");
  });
});

describe("Decisión: pliegues y peso del dashboard solo del año en curso", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 1)); // 01/10/2026
  });
  afterEach(() => vi.useRealTimers());

  const conPliegues = (registros) => ({ nombre: "X", pliegues: registros.map(([fecha, sumatoria]) => ({ fecha, sumatoria })) });

  test("descarta los registros de otros años", () => {
    expect(delAnioActual([{ fecha: "10/12/2025" }, { fecha: "05/02/2026" }])).toEqual([{ fecha: "05/02/2026" }]);
  });

  test("el promedio toma el último registro de ESTE año de cada jugador", () => {
    const plantel = [
      conPliegues([["10/12/2025", 40], ["05/02/2026", 55], ["05/08/2026", 50]]),
      conPliegues([["10/11/2025", 70]]), // solo del año pasado: no cuenta
      conPliegues([["20/03/2026", 60]]),
    ];
    expect(promedioAnioActual(plantel, "pliegues", "sumatoria")).toEqual({ promedio: 55, cantidad: 2 });
  });
});

describe("Decisión: gráfico Peso vs RM", () => {
  test("cada punto es el PROMEDIO de peso y RM de todos los tests del jugador", () => {
    const [ana] = puntosPesoRm([ANA], "fuerzaSent", true);
    expect(ana).toMatchObject({ nombre: "Ana Uno", x: 78, y: 125, activo: true });
  });

  test("los tests sin RM o sin peso no entran al promedio, y quien no tiene ninguno no tiene punto", () => {
    const incompleto = { nombre: "Inc", fuerzaSent: [t("01/03/2026", 1.5, 100, 80), t("01/06/2026", 1.6, null, 82)] };
    expect(puntosPesoRm([incompleto, SIN_DATOS], "fuerzaSent", true)).toEqual([
      { nombre: "Inc", posicion: "", x: 80, y: 100, activo: true },
    ]);
  });

  test("los que ya no están van marcados como no activos (suman a la recta, no se dibujan)", () => {
    expect(puntosPesoRm([BETO], "fuerzaSent", false)[0].activo).toBe(false);
  });

  test("recta de tendencia por mínimos cuadrados", () => {
    const recta = regresionLineal([
      { x: 70, y: 100 },
      { x: 80, y: 120 },
      { x: 90, y: 140 },
    ]);
    expect(recta.pendiente).toBeCloseTo(2);
    expect(recta.valorEn(85)).toBeCloseTo(130);
  });
});

describe("formatos", () => {
  test("fechas 'dd/mm/aaaa'", () => {
    expect(fechaCortaADate("02/09/2026")).toEqual(new Date(2026, 8, 2));
    expect(fechaCortaADate("")).toBeNull();
    expect(fechaDiaMes("02/09/2026")).toBe("02-sept");
    expect(fechaDiaMes(null)).toBe("—");
  });

  test("nombre corto y año de nacimiento (sin año conocido → null)", () => {
    expect(nombreCorto("Juan Pérez García")).toBe("Juan P.");
    expect(anioDeNacimiento("15/04/2008")).toBe(2008);
    expect(anioDeNacimiento("15/04")).toBeNull();
  });
});

describe("Yo-Yo del dashboard", () => {
  const yoyo = (fecha, resultado, metros) => ({ fecha, resultado, metros, comentario: "" });

  test("resume el último test, la diferencia con el anterior, la mejor marca y el estado según la posición", () => {
    // Volante: Aceptable desde 18.5, Muy bueno desde 19.6
    const r = resumenYoyo({
      nombre: "Ana",
      posicion: "Volante",
      yoyo: [yoyo("01/03/2026", "19.1", 2080), yoyo("01/06/2026", "18.6", 1960), yoyo("01/10/2026", "18.8", 2040)],
    });
    expect(r).toMatchObject({
      resultado: "18.8",
      metros: 2040,
      fecha: "01/10/2026",
      deltaMetros: 80,
      mejorResultado: "19.1",
      mejorMetros: 2080,
      tono: "yellow",
      estado: "Aceptable",
      referencia: "18.5 / 19.6",
      cantidad: 3,
    });
  });

  test("sin tests no hay estado; sin posición no se compara", () => {
    expect(resumenYoyo({ nombre: "Beto", posicion: "Central", yoyo: [] })).toMatchObject({ metros: null, estado: null, deltaMetros: null });
    expect(resumenYoyo({ nombre: "Caro", posicion: "", yoyo: [yoyo("01/10/2026", "17.1", 1200)] })).toMatchObject({
      estado: "Sin posición",
      tono: null,
      referencia: null,
    });
  });

  test("cuenta cuántos jugadores quedan en cada estado", () => {
    const conteo = conteoEstadosYoyo([{ estado: "Muy bueno" }, { estado: "Aceptable" }, { estado: "Aceptable" }, { estado: null }, { estado: "Sin posición" }]);
    expect(conteo).toEqual({ "Muy bueno": 1, Aceptable: 2, Insuficiente: 0, "Sin posición": 1, "Sin test": 1 });
  });
});
