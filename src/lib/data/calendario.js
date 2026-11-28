// Eventos del calendario del panel técnico: cumpleaños (tabla `perfiles`),
// partidos de Hacoaj, testeos de fuerza/pliegues y los eventos propios que
// carga el cuerpo técnico. En la v1 esto salía de `/api/calendario`.
//
// Los partidos de Hacoaj ya jugados salen de `partidos_hacoaj`; los que faltan jugar, del fixture de
// soloascenso (`torneo_proximos`, que mantiene el scraper), y se ven como "Pendiente".

import { obtenerPartidosHacoaj } from "./partidos";

function verificar({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

function claveDe(anio, mes, dia) {
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function agregar(eventos, clave, evento) {
  (eventos[clave] ??= []).push(evento);
}

// Eventos del mes pedido, agrupados por fecha ("aaaa-mm-dd"): cumpleaños,
// partidos de Hacoaj y testeos (uno por fecha, no uno por jugador — el
// plantel entero se testea el mismo día). Misma forma que devolvía
// `/api/calendario` en la v1.
//
// `verPartidos`: los partidos de Hacoaj son de Primera D; quien no mira Primera no los ve.
export async function obtenerEventosDelMes(supabase, anio, mes, { verPartidos = true } = {}) {
  const eventos = {};

  // Cumpleaños: quienes están HOY en alguna división (jugadores, técnicos y staff) con fecha de nacimiento. El
  // técnico ve los de sus divisiones (todas, no solo la elegida); el técnico superior y el administrador, todos
  // (la base solo devuelve las pertenencias que cada uno puede mirar). El técnico superior y el administrador no
  // pertenecen a ninguna división, así que no tienen cumpleaños en la app.
  // La división Prueba (cuenta de prueba del club) no tiene cumpleaños.
  const pertenencias = verificar(
    await supabase
      .from("division_integrantes")
      .select("perfil_id, divisiones!inner(slug), perfiles(nombre, fecha_nacimiento)")
      .is("hasta", null)
      .neq("divisiones.slug", "prueba"),
  );
  const personas = new Map();
  for (const f of pertenencias) {
    if (f.perfiles?.fecha_nacimiento) personas.set(f.perfil_id, f.perfiles);
  }
  for (const p of personas.values()) {
    const [, mesNacimiento, dia] = p.fecha_nacimiento.split("-").map(Number);
    if (mesNacimiento === mes) agregar(eventos, claveDe(anio, mes, dia), { tipo: "cumple", nombre: p.nombre });
  }

  const partidos = verPartidos ? await obtenerPartidosHacoaj(supabase) : [];
  for (const p of partidos) {
    const [a, m, d] = p.fecha_raw.split("-").map(Number);
    if (a !== anio || m !== mes) continue;
    agregar(eventos, claveDe(anio, mes, d), {
      tipo: "partido",
      rival: p.rival,
      condicion: p.condicion === "Local" ? "L" : "V",
      resultado: `${p.goles_hacoaj}-${p.goles_rival}`,
      jugado: true,
    });
  }

  // Próximos partidos de Hacoaj (fixture de soloascenso, tabla `torneo_proximos`): "Pendiente".
  const proximos = !verPartidos ? [] : verificar(
    await supabase
      .from("torneo_proximos")
      .select("fecha, equipo_local, equipo_visitante")
      .gte("fecha", claveDe(anio, mes, 1))
      .lte("fecha", claveDe(anio, mes, new Date(anio, mes, 0).getDate()))
      .or("equipo_local.ilike.%hacoaj%,equipo_visitante.ilike.%hacoaj%"),
  );
  for (const p of proximos) {
    const local = /hacoaj/i.test(p.equipo_local);
    agregar(eventos, p.fecha, {
      tipo: "partido",
      rival: local ? p.equipo_visitante : p.equipo_local,
      condicion: local ? "L" : "V",
      resultado: null,
      jugado: false,
    });
  }

  // Eventos propios que cargó el cuerpo técnico (tabla `eventos_calendario`).
  const primero = claveDe(anio, mes, 1);
  const ultimo = claveDe(anio, mes, new Date(anio, mes, 0).getDate());
  const { data: propios, error } = await supabase
    .from("eventos_calendario")
    .select("id, fecha, titulo, icono")
    .gte("fecha", primero)
    .lte("fecha", ultimo)
    .order("creado_en");
  if (error) throw new Error(error.message);
  for (const e of propios) {
    agregar(eventos, e.fecha, { tipo: "custom", id: e.id, titulo: e.titulo, icono: e.icono });
  }

  // Testeos: uno por fecha y tipo (el plantel entero se testea el mismo día).
  const agregarTesteos = (fechas, etiqueta) => {
    for (const fecha of new Set(fechas)) agregar(eventos, fecha, { tipo: "testeo", nombre: etiqueta });
  };
  const [fuerza, pliegues] = await Promise.all([
    supabase.from("fuerza_tests").select("tipo, fecha_test").gte("fecha_test", primero).lte("fecha_test", ultimo),
    supabase.from("pliegues").select("fecha").gte("fecha", primero).lte("fecha", ultimo),
  ]);
  const testsFuerza = verificar(fuerza);
  agregarTesteos(testsFuerza.filter((t) => t.tipo === "sentadilla").map((t) => t.fecha_test), "Testeo de Sentadilla");
  agregarTesteos(testsFuerza.filter((t) => t.tipo === "pecho").map((t) => t.fecha_test), "Testeo de Pecho");
  agregarTesteos(verificar(pliegues).map((t) => t.fecha), "Testeo de Pliegues");

  return eventos;
}
