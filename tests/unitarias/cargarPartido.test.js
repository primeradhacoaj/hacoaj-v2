import { describe, expect, test } from "vitest";
import {
  ESTADISTICAS_VACIAS,
  MINUTOS_PARTIDO,
  agregarCambio,
  armarPartido,
  cambiarAsistenciaDeGol,
  cambiarEstadistica,
  cambiarMinutoDeGol,
  cambiarMinutos,
  crearCadenas,
  cuposDeAsistencia,
  deshacerCambio,
  inicialesDe,
  minutoDeIngreso,
  suplentesDisponibles,
  totales,
} from "@/lib/cargarPartido";

const titulares = () =>
  crearCadenas([
    { jugadorId: "a", pos: "DC" },
    { jugadorId: "b", pos: "MC" },
    { jugadorId: null, pos: "PO" },
  ]);

describe("titulares y banco", () => {
  test("crea una cadena de 90 minutos por cada puesto ocupado", () => {
    const cadenas = titulares();
    expect(cadenas).toHaveLength(2);
    expect(cadenas[0][0]).toMatchObject({ id: "a", pos: "DC", min: MINUTOS_PARTIDO, goles: 0 });
  });

  test("un suplente que ya entró deja de estar disponible", () => {
    const cadenas = agregarCambio(titulares(), 0, "s1", "DC");
    expect(suplentesDisponibles(cadenas, ["s1", "s2", ""])).toEqual(["s2"]);
  });

  test("arma las iniciales del nombre", () => {
    expect(inicialesDe("  juan   carlos perez ")).toBe("JP");
    expect(inicialesDe("Messi")).toBe("M");
  });
});

describe("cambios", () => {
  test("el que entra juega lo que le queda del partido", () => {
    let cadenas = cambiarMinutos(titulares(), 0, 0, "60");
    cadenas = agregarCambio(cadenas, 0, "s1", "DC");
    expect(cadenas[0][1].min).toBe(30);
    expect(minutoDeIngreso(cadenas[0], 1)).toBe(60);
  });

  test("un cambio sin minutos libres entra con 0, nunca negativo", () => {
    const cadenas = agregarCambio(cambiarMinutos(titulares(), 0, 0, "95"), 0, "s1", "DC");
    expect(cadenas[0][1].min).toBe(0);
  });

  test("deshacer un cambio le devuelve los minutos al anterior", () => {
    let cadenas = cambiarMinutos(titulares(), 0, 0, "60");
    cadenas = agregarCambio(cadenas, 0, "s1", "DC");
    cadenas = deshacerCambio(cadenas, 0);
    expect(cadenas[0]).toHaveLength(1);
    expect(cadenas[0][0].min).toBe(MINUTOS_PARTIDO);
  });

  test("no se puede deshacer al titular", () => {
    expect(deshacerCambio(titulares(), 0)[0]).toHaveLength(1);
  });

  test("no modifica las cadenas originales", () => {
    const originales = titulares();
    agregarCambio(originales, 0, "s1", "DC");
    cambiarMinutos(originales, 0, 0, "10");
    expect(originales[0]).toHaveLength(1);
    expect(originales[0][0].min).toBe(MINUTOS_PARTIDO);
  });

  test("minutos vacíos cuentan como 0", () => {
    expect(cambiarMinutos(titulares(), 0, 0, "")[0][0].min).toBe(0);
  });
});

describe("goles y asistencias", () => {
  test("acepta goles hasta los del equipo", () => {
    const { cadenas, error } = cambiarEstadistica(titulares(), 0, 0, "goles", "2", 2);
    expect(error).toBe("");
    expect(totales(cadenas).goles).toBe(2);
    expect(cadenas[0][0].minutoGol).toEqual(["", ""]);
    expect(cadenas[0][0].asistenciaDe).toEqual(["", ""]);
  });

  test("no deja cargar más goles individuales que los del equipo", () => {
    const primero = cambiarEstadistica(titulares(), 0, 0, "goles", "1", 2).cadenas;
    const { cadenas, error } = cambiarEstadistica(primero, 1, 0, "goles", "5", 2);
    expect(error).toContain("más goles");
    expect(cadenas[1][0].goles).toBe(1);
    expect(totales(cadenas).goles).toBe(2);
  });

  test("no deja cargar más asistencias que goles del equipo", () => {
    const { cadenas, error } = cambiarEstadistica(titulares(), 0, 0, "asistencias", "3", 1);
    expect(error).toContain("más asistencias");
    expect(totales(cadenas).asistencias).toBe(1);
  });

  test("bajar los goles recorta sus minutos y asistencias", () => {
    let { cadenas } = cambiarEstadistica(titulares(), 0, 0, "goles", "2", 3);
    cadenas = cambiarMinutoDeGol(cadenas, 0, 0, 0, "15");
    cadenas = cambiarMinutoDeGol(cadenas, 0, 0, 1, "70");
    cadenas = cambiarEstadistica(cadenas, 0, 0, "goles", "1", 3).cadenas;
    expect(cadenas[0][0].minutoGol).toEqual([15]);
    expect(cadenas[0][0].asistenciaDe).toEqual([""]);
  });

  test("el minuto del gol es opcional", () => {
    let { cadenas } = cambiarEstadistica(titulares(), 0, 0, "goles", "1", 1);
    cadenas = cambiarMinutoDeGol(cadenas, 0, 0, 0, "");
    expect(cadenas[0][0].minutoGol).toEqual([""]);
  });

  // Error conocido: un -1 descuenta del total y deja a otro jugador con más goles que el equipo.
  test.fails("no acepta goles negativos", () => {
    const { cadenas } = cambiarEstadistica(titulares(), 0, 0, "goles", "-1", 2);
    expect(cadenas[0][0].goles).toBe(0);
  });

  test("cuenta las asistencias declaradas y las ya usadas", () => {
    let { cadenas } = cambiarEstadistica(titulares(), 0, 0, "goles", "1", 2);
    cadenas = cambiarEstadistica(cadenas, 1, 0, "asistencias", "2", 2).cadenas;
    cadenas = cambiarAsistenciaDeGol(cadenas, 0, 0, 0, "b");
    const { cupo, usadas } = cuposDeAsistencia(cadenas);
    expect(cupo.get("b")).toBe(2);
    expect(usadas.get("b")).toBe(1);
  });
});

describe("tarjetas", () => {
  test("una amarilla reemplaza a la roja", () => {
    let { cadenas } = cambiarEstadistica(titulares(), 0, 0, "tr", "1", 0);
    cadenas = cambiarEstadistica(cadenas, 0, 0, "ta", "1", 0).cadenas;
    expect(cadenas[0][0]).toMatchObject({ ta: 1, tr: 0 });
  });

  test("una roja reemplaza a la amarilla", () => {
    let { cadenas } = cambiarEstadistica(titulares(), 0, 0, "ta", "1", 0);
    cadenas = cambiarEstadistica(cadenas, 0, 0, "tr", "1", 0).cadenas;
    expect(cadenas[0][0]).toMatchObject({ ta: 0, tr: 1 });
  });
});

describe("lo que se envía a la base", () => {
  function partidoCompleto() {
    let cadenas = cambiarMinutos(titulares(), 0, 0, "70");
    cadenas = agregarCambio(cadenas, 0, "s1", "DC");
    cadenas = cambiarEstadistica(cadenas, 0, 0, "goles", "1", 2).cadenas;
    cadenas = cambiarMinutoDeGol(cadenas, 0, 0, 0, "25");
    cadenas = cambiarEstadistica(cadenas, 1, 0, "asistencias", "1", 2).cadenas;
    cadenas = cambiarAsistenciaDeGol(cadenas, 0, 0, 0, "b");
    cadenas = cambiarEstadistica(cadenas, 0, 1, "goles", "1", 2).cadenas;
    cadenas = cambiarEstadistica(cadenas, 1, 0, "ta", "1", 2).cadenas;
    return armarPartido({
      info: {
        fecha: "2026-08-15",
        rival: "Rival FC",
        condicion: "Local",
        golesHacoaj: "2",
        golesRival: "1",
        estadisticas: { ...ESTADISTICAS_VACIAS, remates_af: "7" },
      },
      formacion: "4-4-2",
      capitanId: "a",
      cadenas,
      banco: ["s1", "s2"],
    });
  }

  test("convierte el marcador y deja vacías las estadísticas sin cargar", () => {
    const partido = partidoCompleto();
    expect(partido).toMatchObject({ goles_hacoaj: 2, goles_rival: 1, capitan_id: "a", remates_af: 7, corners_af: "" });
  });

  test("incluye titulares, el que entró y el citado que no jugó", () => {
    expect(partidoCompleto().jugadores).toEqual([
      { perfil_id: "a", posicion: "DC", titular: true, minutos: 70 },
      { perfil_id: "s1", posicion: "DC", titular: false, minutos: 20 },
      { perfil_id: "b", posicion: "MC", titular: true, minutos: 90 },
      { perfil_id: "s2", posicion: "", titular: false, minutos: 0 },
    ]);
  });

  test("incluye goles con asistencia y minuto", () => {
    expect(partidoCompleto().goles).toEqual([
      { perfil_id: "a", asistencia_de_id: "b", minuto: 25 },
      { perfil_id: "s1", asistencia_de_id: "", minuto: "" },
    ]);
  });

  test("incluye el cambio con su minuto", () => {
    expect(partidoCompleto().cambios).toEqual([{ entra_id: "s1", sale_id: "a", minuto: 70 }]);
  });

  test("incluye las tarjetas", () => {
    expect(partidoCompleto().tarjetas).toEqual([{ perfil_id: "b", tipo: "amarilla" }]);
  });
});
