import { obtenerPostPartidoPlantel } from "@/lib/data/encuestasPlantel";
import { filtroParaDivision, obtenerDivisiones } from "@/lib/data/divisiones";
import { createClient } from "@/lib/supabase/server";
import MarcoEncuesta from "../_componentes/MarcoEncuesta";
import PostPartido from "./PostPartido";

export const metadata = {
  title: "Respuestas Post Partido",
};

export default async function PostPartidoPage() {
  const supabase = await createClient();
  const { actual } = await obtenerDivisiones();
  const respuestas = await obtenerPostPartidoPlantel(supabase, await filtroParaDivision(supabase, actual));
  return (
    <MarcoEncuesta
      titulo="Respuestas Post Partido"
      descripcion="Información cargada por los jugadores después de cada partido"
    >
      <PostPartido respuestas={respuestas} />
    </MarcoEncuesta>
  );
}
