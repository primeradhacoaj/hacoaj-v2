// Períodos de pertenencia a una división (tabla `division_integrantes`): `desde` incluido, `hasta` NO incluido
// (el día en que se va ya no cuenta); `hasta` vacío = está hoy. Las fechas van como texto "aaaa-mm-dd", que se
// pueden comparar directo.
//
// Regla acordada para mirar una división:
//   · Un registro (test, pliegue, pesaje, encuesta) cuenta si se hizo MIENTRAS la persona estaba en esa división.
//   · Primera D suma a todos los que estuvieron alguna vez (la línea de tendencia usa los datos históricos).
//   · En las juveniles solo cuentan los que están hoy. Excepción: la línea de tendencia del dashboard, que en todas
//     las divisiones suma a los que estuvieron (ver obtenerJugadoresConHistorial en src/lib/data/plantel.js).

const ZONA = "America/Argentina/Buenos_Aires";

// Instante guardado en la base (timestamptz) -> "aaaa-mm-dd" según el día en Argentina.
export function diaArgentina(instante) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(instante),
  );
}

export function enPeriodo(fechaIso, { desde, hasta }) {
  return fechaIso >= desde && (!hasta || fechaIso < hasta);
}

// Filas [{ perfil_id, desde, hasta }] -> Map perfilId -> [{ desde, hasta }]
export function agruparPeriodos(filas) {
  const porPerfil = new Map();
  for (const f of filas) {
    if (!porPerfil.has(f.perfil_id)) porPerfil.set(f.perfil_id, []);
    porPerfil.get(f.perfil_id).push({ desde: f.desde, hasta: f.hasta ?? null });
  }
  return porPerfil;
}

// Quiénes están HOY en la división (tienen un período abierto).
export function actualesDe(periodosPorPerfil) {
  const actuales = new Set();
  for (const [perfilId, periodos] of periodosPorPerfil) {
    if (periodos.some((p) => !p.hasta)) actuales.add(perfilId);
  }
  return actuales;
}

// Devuelve (perfilId, fechaIso) => boolean: si ese registro cuenta para la división.
//   soloActuales  true en las juveniles: además, la persona tiene que estar hoy en la división
export function filtroDeDivision(periodosPorPerfil, { soloActuales = false } = {}) {
  const actuales = soloActuales ? actualesDe(periodosPorPerfil) : null;
  return (perfilId, fechaIso) => {
    const periodos = periodosPorPerfil.get(perfilId);
    if (!periodos || !fechaIso) return false;
    if (actuales && !actuales.has(perfilId)) return false;
    return periodos.some((p) => enPeriodo(fechaIso, p));
  };
}
