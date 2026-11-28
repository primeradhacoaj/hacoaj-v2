import PantallaPanel from "@/components/PantallaPanel";
import { obtenerEventosDelMes } from "@/lib/data/calendario";
import { SLUG_PRIMERA, obtenerDivisiones } from "@/lib/data/divisiones";
import { createClient } from "@/lib/supabase/server";
import CalendarioPanel from "./CalendarioPanel";

export const metadata = {
  title: "Calendario",
};

export default async function CalendarioPage() {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth() + 1;
  const { divisiones } = await obtenerDivisiones();
  const verPartidos = divisiones.some((d) => d.slug === SLUG_PRIMERA);
  const eventos = await obtenerEventosDelMes(await createClient(), anio, mes, { verPartidos });

  return (
    <PantallaPanel titulo="Calendario">
      <CalendarioPanel anioInicial={anio} mesInicial={mes} eventosIniciales={eventos} />
    </PantallaPanel>
  );
}
