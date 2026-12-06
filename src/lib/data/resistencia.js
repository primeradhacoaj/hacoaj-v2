// CAPA DE DATOS de resistencia (Yo-Yo), leída de la tabla `resistencia_tests`.
//
// No se filtra por persona a mano: la RLS hace que un jugador reciba solo sus tests, y que el cuerpo técnico reciba los
// de su gente.

import { clasificar, distancia } from "@/lib/resistencia";
import { leerTodo } from "./leerTodo";

// "2026-10-19" -> "19/10/2026" (el formato de las pantallas de mediciones)
function fechaCorta(iso) {
  if (!iso) return "";
  const [anio, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${anio}`;
}

// Tests del jugador conectado, del más nuevo al más viejo: [{ fecha, fechaIso, resultado, metros, comentario }].
// `supabase` es el cliente del navegador.
export async function obtenerMiResistencia(supabase) {
  const { data, error } = await supabase
    .from("resistencia_tests")
    .select("fecha, resultado, comentario")
    .eq("prueba", "yoyo")
    .order("fecha", { ascending: false });
  if (error) throw new Error(error.message);
  return data.map((t) => ({
    fecha: fechaCorta(t.fecha),
    fechaIso: t.fecha,
    resultado: t.resultado,
    metros: distancia(t.resultado),
    comentario: t.comentario ?? "",
  }));
}

// Historial de todo el plantel para el panel (cliente del servidor). Del más nuevo al más viejo.
// `incluir(perfilId, fechaIso)`: qué registros mostrar (el filtro de la división elegida); sin él, todos.
export async function obtenerHistorialResistenciaPlantel(supabase, incluir = null) {
  const todas = await leerTodo(() =>
    supabase
      .from("resistencia_tests")
      .select("id, perfil_id, fecha, resultado, comentario, perfiles(nombre, posicion)")
      .eq("prueba", "yoyo")
      .order("fecha", { ascending: false })
      .order("id"),
  );
  return todas
    .filter((t) => !incluir || incluir(t.perfil_id, t.fecha))
    .map((t) => {
      const estado = clasificar(t.resultado, t.perfiles?.posicion);
      return {
        jugador: t.perfiles?.nombre ?? "",
        posicion: t.perfiles?.posicion ?? "",
        fecha: fechaCorta(t.fecha),
        resultado: t.resultado,
        metros: distancia(t.resultado),
        estado: estado ? estado.texto : "Sin posición",
        comentario: t.comentario ?? "",
      };
    });
}
