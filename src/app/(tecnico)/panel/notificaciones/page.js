import PantallaPanel from "@/components/PantallaPanel";
import { obtenerResumenPush } from "@/lib/data/notificaciones";
import { obtenerDivisiones, obtenerPeriodos } from "@/lib/data/divisiones";
import { actualesDe } from "@/lib/periodos";
import { createClient } from "@/lib/supabase/server";
import EnviarNotificacion from "./EnviarNotificacion";

export const metadata = {
  title: "Enviar notificación",
};

export default async function NotificacionesPage() {
  const supabase = await createClient();
  const { actual } = await obtenerDivisiones();
  // Solo los jugadores que están hoy en la división elegida ("Todos" = todos los de esta división).
  const [resumen, periodos] = await Promise.all([obtenerResumenPush(supabase), obtenerPeriodos(supabase, actual?.id)]);
  const actuales = actualesDe(periodos);
  const jugadores = resumen.filter((j) => actuales.has(j.id));

  return (
    <PantallaPanel titulo="Enviar notificación" volverHref="/panel/configuracion" volverTexto="Configuración" angosto>
      <EnviarNotificacion jugadores={jugadores} division={actual?.nombre ?? ""} />
    </PantallaPanel>
  );
}
