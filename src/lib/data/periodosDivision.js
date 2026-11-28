// Períodos de pertenencia a una división, leídos de la base. Sirve tanto en el servidor como en el navegador
// (recibe el cliente de Supabase); la división elegida y las visibles están en `divisiones.js` (solo servidor).

import { agruparPeriodos, filtroDeDivision } from "@/lib/periodos";
import { leerTodo } from "./leerTodo";

// Períodos de todos los que están o estuvieron en una división: Map perfilId -> [{ desde, hasta }].
// (La base solo devuelve las filas de las divisiones que la persona puede mirar.)
export async function obtenerPeriodos(supabase, divisionId) {
  if (!divisionId) return new Map();
  const filas = await leerTodo(() =>
    supabase.from("division_integrantes").select("id, perfil_id, desde, hasta").eq("division_id", divisionId).order("id"),
  );
  return agruparPeriodos(filas);
}

// Filtro de registros para la división elegida, con la regla acordada (ver `src/lib/periodos.js`):
// en Primera D, todos los que estuvieron; en las juveniles, solo los que están hoy.
export async function filtroParaDivision(supabase, actual) {
  if (!actual) return () => false;
  const periodos = await obtenerPeriodos(supabase, actual.id);
  return filtroDeDivision(periodos, { soloActuales: !actual.esPrimera });
}
