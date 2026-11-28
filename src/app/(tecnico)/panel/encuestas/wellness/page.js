import { obtenerWellnessPlantel } from "@/lib/data/encuestasPlantel";
import { filtroParaDivision, obtenerDivisiones } from "@/lib/data/divisiones";
import { createClient } from "@/lib/supabase/server";
import MarcoEncuesta from "../_componentes/MarcoEncuesta";
import Wellness from "./Wellness";

export const metadata = {
  title: "Respuestas Wellness",
};

export default async function WellnessPage() {
  const supabase = await createClient();
  const { actual } = await obtenerDivisiones();
  const respuestas = await obtenerWellnessPlantel(supabase, await filtroParaDivision(supabase, actual));
  return (
    <MarcoEncuesta
      titulo="Respuestas Wellness"
      descripcion="Sueño, estrés, fatiga y dolor muscular cargados por los jugadores"
    >
      <Wellness respuestas={respuestas} />
    </MarcoEncuesta>
  );
}
