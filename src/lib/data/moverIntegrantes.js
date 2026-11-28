// Sumar o sacar a una persona de una división (solo técnico superior y administrador; en Prueba, solo el
// administrador). Lo controla la base: las funciones `division_agregar` / `division_sacar` verifican el rol y las
// fechas, y el estado activo/inactivo se recalcula solo.
// `supabase` es el cliente del navegador. Devuelven { ok: true } o { ok: false, error }.

// Mensajes que manda la base (permiso, dato inválido, ya existe): se muestran tal cual, están en español.
const CODIGOS_CON_MENSAJE = ["42501", "22023", "23505"];

function resultado(error, porDefecto) {
  if (!error) return { ok: true };
  return { ok: false, error: CODIGOS_CON_MENSAJE.includes(error.code) ? error.message : porDefecto };
}

// desde: "aaaa-mm-dd" (vacío = hoy)
export async function agregarADivision(supabase, { perfilId, divisionId, desde }) {
  const { error } = await supabase.rpc("division_agregar", {
    p_perfil: perfilId,
    p_division: divisionId,
    p_desde: desde || null,
  });
  return resultado(error, "No se pudo agregar a la división. Probá de nuevo");
}

// hasta: "aaaa-mm-dd" (vacío = hoy). Es el día en que deja de estar.
export async function sacarDeDivision(supabase, { perfilId, divisionId, hasta }) {
  const { error } = await supabase.rpc("division_sacar", {
    p_perfil: perfilId,
    p_division: divisionId,
    p_hasta: hasta || null,
  });
  return resultado(error, "No se pudo sacar de la división. Probá de nuevo");
}
