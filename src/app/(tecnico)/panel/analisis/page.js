import { obtenerResumenTorneoHacoaj } from "@/lib/data/analisisTorneo";
import { obtenerDivisiones } from "@/lib/data/divisiones";
import { obtenerJugadoresConHistorial } from "@/lib/data/plantel";
import { createClient } from "@/lib/supabase/server";
import AnalisisPanel from "./AnalisisPanel";

export const metadata = {
  title: "Análisis Plantel 2026",
};

export default async function AnalisisPage() {
  const supabase = await createClient();
  const { divisiones, actual } = await obtenerDivisiones();
  // Promocional 2026 es de Primera D: con otra división no se pide ni se muestra.
  const [{ jugadores, regresionExtra, posiciones }, torneo] = await Promise.all([
    obtenerJugadoresConHistorial(supabase, actual ?? { id: null, esPrimera: false }),
    actual?.esPrimera ? obtenerResumenTorneoHacoaj(supabase) : null,
  ]);
  return (
    <AnalisisPanel
      jugadores={jugadores}
      regresionExtra={regresionExtra}
      posiciones={posiciones}
      torneo={torneo}
      divisiones={divisiones}
      division={actual}
    />
  );
}
