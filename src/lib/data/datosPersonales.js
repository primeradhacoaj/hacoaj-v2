// CAPA DE DATOS del formulario "Completá tus datos" del jugador: guarda fecha de nacimiento, posición y pierna hábil
// con la función `completar_mis_datos` (solo el propio perfil y solo lo que falta; ver la migración
// 20261208120000_completar_mis_datos.sql). Recibe el cliente de Supabase del navegador.

export async function completarMisDatos(supabase, { fechaNacimiento, posicion, piernaHabil }) {
  const { error } = await supabase.rpc("completar_mis_datos", {
    p_fecha_nacimiento: fechaNacimiento || null,
    p_posicion: posicion || null,
    p_pierna_habil: piernaHabil || null,
  });
  if (!error) return { ok: true };
  // Los errores propios de la función ya vienen en español.
  if (["22023", "42501"].includes(error.code)) return { ok: false, error: error.message };
  return { ok: false, error: "No se pudieron guardar tus datos. Probá de nuevo" };
}
