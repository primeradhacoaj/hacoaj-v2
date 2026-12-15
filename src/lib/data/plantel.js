// CAPA DE DATOS del plantel para el panel técnico, leída de Supabase: la ficha de
// cada persona (tabla `perfiles`) y el historial de fuerza, pliegues y pesos de
// TODO el plantel. En la v1 salía de la hoja "Usuarios" y de las hojas de
// fuerza/pliegues; devuelve la misma forma que las respuestas de la v1
// (`/api/jugadores-panel`, `/api/historial-fuerza-raw`, `/api/historial-pliegues-raw`).
//
// Todas las funciones reciben el cliente de Supabase (el del servidor, ver
// `@/lib/supabase/server`). Quién puede ver qué lo decide la base con RLS: el
// técnico y el administrador leen todo; un jugador solo recibiría lo suyo.

import { actualesDe, filtroDeDivision } from "@/lib/periodos";
import { obtenerPeriodos } from "./periodosDivision";
import { obtenerHistorialResistenciaPlantel } from "./resistencia";
import { leerTodo } from "./leerTodo";

// "2026-09-20" -> "20/09/2026" (el formato que usan las pantallas)
function fechaCorta(iso) {
  if (!iso) return "";
  const [anio, mes, dia] = iso.split("T")[0].split("-");
  return `${dia}/${mes}/${anio}`;
}

// El año 1900 es un valor de relleno de la planilla (se cargó solo día y mes porque no se
// conoce el año): sirve para el calendario de cumpleaños, pero no para calcular la edad.
function calcularEdad(fechaIso) {
  if (!fechaIso || fechaIso < "1901-01-01") return null;
  const nacimiento = new Date(`${fechaIso}T00:00:00`);
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  if (
    hoy.getMonth() < nacimiento.getMonth() ||
    (hoy.getMonth() === nacimiento.getMonth() && hoy.getDate() < nacimiento.getDate())
  ) {
    edad--;
  }
  return edad;
}

const numero = (v) => (v === null || v === undefined ? null : Number(v));

// Quién está mirando: su rol y su id de login (para marcar "mi propia cuenta" en la lista).
async function quienSoy(supabase) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { rol: null, authId: null };
  const { data } = await supabase.from("perfiles").select("rol").eq("auth_user_id", user.id).maybeSingle();
  return { rol: data?.rol ?? null, authId: user.id };
}

// Lista de personas para la grilla de "Jugadores", con las posiciones presentes
// (para el filtro). El técnico ve a los jugadores; el administrador ve además al
// resto (técnico, staff y administradores), igual que en la v1.
//
// Con `divisionId` se muestra esa división: quienes están hoy (Activo) y quienes estuvieron y ya no están en
// ningún plantel (Inactivo). Quien pasó a otra división ya no aparece acá. El técnico superior y el administrador
// no pertenecen a ninguna división: el administrador los ve siempre. Sin `divisionId`, todos (como antes).
export async function obtenerJugadoresPanel(supabase, { divisionId = null } = {}) {
  const { rol, authId } = await quienSoy(supabase);
  const perfiles = await leerTodo(() => {
    let consulta = supabase
      .from("perfiles")
      .select("id, auth_user_id, usuario, nombre, rol, posicion, pierna_habil, altura, fecha_nacimiento, estado, foto_path, acceso_bloqueado")
      .order("nombre");
    if (rol !== "administrador") consulta = consulta.eq("rol", "jugador");
    return consulta;
  });
  const pesos = await leerTodo(() => supabase.from("pesos").select("perfil_id, fecha, peso").order("fecha"));
  const pertenencias = await leerTodo(() =>
    supabase
      .from("division_integrantes")
      .select("id, perfil_id, division_id, desde, hasta, divisiones(nombre, slug, orden)")
      .order("desde")
      .order("id"),
  );
  const divisionesDe = new Map();
  for (const f of pertenencias) {
    if (!divisionesDe.has(f.perfil_id)) divisionesDe.set(f.perfil_id, []);
    divisionesDe.get(f.perfil_id).push({
      divisionId: f.division_id,
      nombre: f.divisiones?.nombre ?? "",
      orden: f.divisiones?.orden ?? 0,
      desde: f.desde,
      hasta: f.hasta,
    });
  }

  let enDivision = () => true;
  let estadoDe = (p) => p.estado;
  if (divisionId) {
    const periodos = await obtenerPeriodos(supabase, divisionId);
    const actuales = actualesDe(periodos);
    const sinDivision = ["tecnico_superior", "administrador"];
    enDivision = (p) =>
      sinDivision.includes(p.rol) || actuales.has(p.id) || (periodos.has(p.id) && p.estado === "inactivo");
    estadoDe = (p) => (sinDivision.includes(p.rol) ? p.estado : actuales.has(p.id) ? "activo" : "inactivo");
  }

  const ultimoPeso = new Map();
  for (const p of pesos) ultimoPeso.set(p.perfil_id, numero(p.peso)); // vienen de más viejo a más nuevo

  const jugadores = perfiles.filter(enDivision).map((p) => ({
    jugador_id: p.id,
    nombre: p.nombre,
    usuario: p.usuario ?? "",
    posicion: p.posicion ?? "",
    piernaHabil: p.pierna_habil ?? "",
    altura: numero(p.altura),
    // sin año conocido (relleno 1900) se muestra solo "dd/mm"
    nacimiento: p.fecha_nacimiento < "1901-01-01" ? fechaCorta(p.fecha_nacimiento).slice(0, 5) : fechaCorta(p.fecha_nacimiento),
    edad: calcularEdad(p.fecha_nacimiento),
    estado: estadoDe(p) === "activo" ? "Activo" : "Inactivo",
    rol_jugador: p.rol,
    // Para editar (solo lo usa el administrador): fecha en formato ISO, ruta de la foto y si tiene login.
    fechaNacimiento: p.fecha_nacimiento ?? "",
    fotoPath: p.foto_path ?? null,
    tieneAcceso: p.auth_user_id !== null,
    // Tiene usuario pero el administrador le bloqueó la entrada a la app (no depende del estado).
    accesoBloqueado: p.auth_user_id !== null && p.acceso_bloqueado === true,
    esMio: p.auth_user_id !== null && p.auth_user_id === authId,
    peso: ultimoPeso.get(p.id) ?? null,
    // Períodos en cada división (del más viejo al más nuevo) y las divisiones en las que está hoy.
    divisiones: divisionesDe.get(p.id) ?? [],
    divisionesActuales: (divisionesDe.get(p.id) ?? [])
      .filter((d) => !d.hasta)
      .sort((a, b) => a.orden - b.orden)
      .map((d) => d.nombre),
    foto: p.foto_path
      ? supabase.storage.from("avatares").getPublicUrl(p.foto_path).data.publicUrl
      : null,
  }));

  const posiciones = [...new Set(jugadores.map((j) => j.posicion).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
  return { jugadores, posiciones };
}

// Historial de fuerza de todo el plantel (para la ficha de cada jugador y para
// el historial completo del plantel). Del más nuevo al más viejo.
// `incluir(perfilId, fechaIso)`: qué registros mostrar (el filtro de la división elegida); sin él, todos.
export async function obtenerHistorialFuerzaPlantel(supabase, incluir = null) {
  const todas = await leerTodo(() =>
    supabase
      .from("fuerza_tests")
      .select("perfil_id, tipo, fecha_test, peso, carga_externa, vmp, rm_estimado, f_relativa, comentario, perfiles(nombre)")
      .order("fecha_test", { ascending: false })
      .order("id"),
  );
  const filas = incluir ? todas.filter((f) => incluir(f.perfil_id, f.fecha_test)) : todas;
  const comoFila = (f) => ({
    jugador: f.perfiles.nombre,
    fecha: fechaCorta(f.fecha_test),
    peso: numero(f.peso),
    carga: numero(f.carga_externa),
    vmp: numero(f.vmp),
    rm: numero(f.rm_estimado),
    fRelativa: numero(f.f_relativa),
    comentario: f.comentario ?? "",
  });
  return {
    sentadilla: filas.filter((f) => f.tipo === "sentadilla").map(comoFila),
    pecho: filas.filter((f) => f.tipo === "pecho").map(comoFila),
  };
}

// Historial de pliegues y pesos de todo el plantel. Del más nuevo al más viejo.
// `incluir(perfilId, fechaIso)`: qué registros mostrar (el filtro de la división elegida); sin él, todos.
export async function obtenerHistorialPlieguesPlantel(supabase, incluir = null) {
  const [todosPliegues, todosPesos] = await Promise.all([
    leerTodo(() =>
      supabase
        .from("pliegues")
        .select(
          "perfil_id, fecha, peso, talla, imc, pl_tricipital, pl_subescapular, pl_supraespinal, pl_abdominal, pl_muslo, pl_pantorrilla, sumatoria_6, peso_ideal, comentario, perfiles(nombre)",
        )
        .order("fecha", { ascending: false })
        .order("id"),
    ),
    leerTodo(() =>
      supabase.from("pesos").select("perfil_id, fecha, peso, perfiles(nombre)").order("fecha", { ascending: false }).order("id"),
    ),
  ]);
  const cuenta = (r) => !incluir || incluir(r.perfil_id, r.fecha);
  const pliegues = todosPliegues.filter(cuenta);
  const pesos = todosPesos.filter(cuenta);
  return {
    pliegues: pliegues.map((p) => ({
      jugador: p.perfiles.nombre,
      fecha: fechaCorta(p.fecha),
      peso: numero(p.peso),
      talla: numero(p.talla), // en cm
      imc: numero(p.imc),
      plTricipital: numero(p.pl_tricipital),
      plSubescapular: numero(p.pl_subescapular),
      plSupraespinal: numero(p.pl_supraespinal),
      plAbdominal: numero(p.pl_abdominal),
      plMuslo: numero(p.pl_muslo),
      plPantorrilla: numero(p.pl_pantorrilla),
      sumatoria6: numero(p.sumatoria_6),
      pesoIdeal: numero(p.peso_ideal),
      comentario: p.comentario ?? "",
    })),
    pesos: pesos.map((p) => ({ jugador: p.perfiles.nombre, fecha: fechaCorta(p.fecha), peso: numero(p.peso) })),
  };
}

// "dd/mm/aaaa" -> Date, para ordenar cronológicamente.
function comoFecha(fechaCorta) {
  const [dd, mm, aa] = fechaCorta.split("/").map(Number);
  return new Date(aa, mm - 1, dd);
}

// Jugadores ACTIVOS con su propio historial de fuerza (sentadilla, pecho),
// pliegues, pesos y Yo-Yo, cada uno del más viejo al más nuevo (para el Dashboard de
// análisis: promedios, evolución y comparar el último registro contra el primero).
// Igual que el dashboard de la v1: solo jugadores activos, sin la cuenta de
// prueba `hacoaj` ("Primera Hacoaj").
//
// Con `division` ({ id, esPrimera }) se mira esa división, con la regla acordada:
//   · Jugadores: los que están HOY en la división.
//   · Cada medición cuenta si se hizo mientras el jugador estaba en esa división
//     (un test de cuando estaba solo en 4ta no entra en Primera).
//   · Línea de tendencia (regresionExtra): en TODAS las divisiones, los que estuvieron y ya
//     no están, con sus mediciones de cuando estaban (decidido 2026-12-07; antes las
//     juveniles no sumaban a nadie). No se dibujan como puntos.
export async function obtenerJugadoresConHistorial(supabase, division = null) {
  const [{ jugadores, posiciones }, periodos] = await Promise.all([
    obtenerJugadoresPanel(supabase),
    division ? obtenerPeriodos(supabase, division.id) : null,
  ]);
  // El dashboard usa la misma regla en todas las divisiones (las demás pantallas de juveniles siguen con solo los actuales).
  const incluir = division ? filtroDeDivision(periodos) : null;
  const actuales = division ? actualesDe(periodos) : null;
  const [fuerza, composicion, resistencia] = await Promise.all([
    obtenerHistorialFuerzaPlantel(supabase, incluir),
    obtenerHistorialPlieguesPlantel(supabase, incluir),
    obtenerHistorialResistenciaPlantel(supabase, incluir),
  ]);

  const porOrden = (a, b) => comoFecha(a.fecha) - comoFecha(b.fecha);
  const de = (lista, nombre) => lista.filter((r) => r.jugador === nombre).sort(porOrden);

  const esJugador = (j) => j.rol_jugador === "jugador" && j.usuario !== "hacoaj";
  const activos = jugadores.filter(
    (j) => esJugador(j) && (division ? actuales.has(j.jugador_id) : j.estado === "Activo"),
  );
  const conHistorial = activos.map((j) => ({
    ...j,
    fuerzaSent: de(fuerza.sentadilla, j.nombre),
    fuerzaPecho: de(fuerza.pecho, j.nombre),
    pliegues: de(composicion.pliegues, j.nombre),
    pesos: de(composicion.pesos, j.nombre),
    // Yo-Yo IR1: { fecha, resultado ("18.5"), metros, estado, comentario }, del más viejo al más nuevo.
    yoyo: de(resistencia, j.nombre),
  }));

  // Jugadores INACTIVOS con mediciones: no se muestran, pero suman a la línea de
  // tendencia de los gráficos de dispersión (como `regression_extra` en la v1).
  const regresionExtra = jugadores
    .filter((j) =>
      division
        ? esJugador(j) && periodos.has(j.jugador_id) && !actuales.has(j.jugador_id)
        : esJugador(j) && j.estado !== "Activo",
    )
    .map((j) => ({
      nombre: j.nombre,
      posicion: j.posicion,
      altura: j.altura,
      fuerzaSent: de(fuerza.sentadilla, j.nombre),
      fuerzaPecho: de(fuerza.pecho, j.nombre),
      pliegues: de(composicion.pliegues, j.nombre),
    }))
    .filter((j) => j.fuerzaSent.length || j.fuerzaPecho.length || j.pliegues.length);

  return {
    jugadores: conHistorial,
    regresionExtra,
    posiciones: [...new Set(conHistorial.map((j) => j.posicion).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
  };
}
