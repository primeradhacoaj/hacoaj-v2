// CAPA DE DATOS de la foto propia: cualquier persona con sesión cambia o saca SU foto de perfil.
//
// La foto se achica a 400 px, se sube a `avatares/propias/<id del perfil>/<aleatorio>.jpg` (la base solo deja subir a
// la carpeta propia) y la función `cambiar_mi_foto` la deja como foto del perfil. La anterior se borra si estaba en la
// carpeta propia; si la había subido el administrador queda guardada (ver la migración `20261216120000_mi_foto.sql`).
//
// Reciben el cliente de Supabase del navegador (`@/lib/supabase/client`). Devuelven { ok: true } o { ok: false, error }.

import { achicar } from "./gestionJugadores";

const BUCKET = "avatares";
const carpeta = (perfilId) => `propias/${perfilId}/`;

async function borrarSiEsPropia(supabase, perfilId, path) {
  if (path && path.startsWith(carpeta(perfilId))) await supabase.storage.from(BUCKET).remove([path]);
}

export async function cambiarMiFoto(supabase, perfilId, archivo) {
  let blob;
  try {
    blob = await achicar(archivo);
  } catch {
    return { ok: false, error: "No se pudo leer la imagen. Probá con otra foto" };
  }
  const path = `${carpeta(perfilId)}${crypto.randomUUID()}.jpg`;
  const subida = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (subida.error) return { ok: false, error: "No se pudo subir la foto. Probá de nuevo" };

  const { data: anterior, error } = await supabase.rpc("cambiar_mi_foto", { p_path: path });
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    return { ok: false, error: "No se pudo guardar la foto. Probá de nuevo" };
  }
  await borrarSiEsPropia(supabase, perfilId, anterior);
  return { ok: true };
}

export async function quitarMiFoto(supabase, perfilId) {
  const { data: anterior, error } = await supabase.rpc("cambiar_mi_foto", { p_path: null });
  if (error) return { ok: false, error: "No se pudo sacar la foto. Probá de nuevo" };
  await borrarSiEsPropia(supabase, perfilId, anterior);
  return { ok: true };
}
