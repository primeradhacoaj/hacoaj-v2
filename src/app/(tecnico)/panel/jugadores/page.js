import {
  obtenerHistorialFuerzaPlantel,
  obtenerHistorialPlieguesPlantel,
  obtenerJugadoresPanel,
} from "@/lib/data/plantel";
import { obtenerDivisiones } from "@/lib/data/divisiones";
import { createClient } from "@/lib/supabase/server";
import Jugadores from "./Jugadores";

export const metadata = {
  title: "Jugadores",
};

export default async function JugadoresPage() {
  const supabase = await createClient();
  const { actual, divisiones, veTodas } = await obtenerDivisiones();
  // La lista es de la división elegida; el historial de cada ficha es completo (las mediciones son del jugador).
  const [{ jugadores, posiciones }, historialFuerza, historialPliegues] = await Promise.all([
    obtenerJugadoresPanel(supabase, { divisionId: actual?.id ?? null }),
    obtenerHistorialFuerzaPlantel(supabase),
    obtenerHistorialPlieguesPlantel(supabase),
  ]);

  return (
    <Jugadores
      jugadores={jugadores}
      posiciones={posiciones}
      historialFuerza={historialFuerza}
      historialPliegues={historialPliegues}
      divisiones={divisiones}
      puedeMover={veTodas}
      divisionActualId={actual?.id ?? ""}
    />
  );
}
