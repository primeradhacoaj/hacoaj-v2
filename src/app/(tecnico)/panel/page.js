import { obtenerDivisiones } from "@/lib/data/divisiones";
import PanelTecnico from "./PanelTecnico";

export const metadata = {
  title: "Panel técnico",
};

// Las opciones del Torneo (Promocional) son de Primera D: se ven solo con Primera D elegida.
export default async function PanelPage() {
  const { actual } = await obtenerDivisiones();
  return <PanelTecnico esPrimera={Boolean(actual?.esPrimera)} />;
}
