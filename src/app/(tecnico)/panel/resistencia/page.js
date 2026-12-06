import PantallaPanel from "@/components/PantallaPanel";
import { filtroParaDivision, obtenerDivisiones } from "@/lib/data/divisiones";
import { obtenerHistorialResistenciaPlantel } from "@/lib/data/resistencia";
import { createClient } from "@/lib/supabase/server";
import TablaHistorialPlantel from "../../_componentes/TablaHistorialPlantel";

export const metadata = {
  title: "Historial de resistencia",
};

const COLUMNAS = [
  { key: "jugador", titulo: "Jugador" },
  { key: "posicion", titulo: "Posición" },
  { key: "fecha", titulo: "Fecha" },
  { key: "resultado", titulo: "Resultado (nivel.pasada)" },
  { key: "metros", titulo: "Distancia (m)", num: true, decimales: 0, hl: true },
  { key: "estado", titulo: "Referencia" },
  { key: "comentario", titulo: "Comentario" },
];

// Historial del Yo-Yo del plantel (tipo planilla, igual que los de fuerza y pliegues), con la división elegida.
export default async function ResistenciaPlantelPage() {
  const supabase = await createClient();
  const { actual } = await obtenerDivisiones();
  const filas = await obtenerHistorialResistenciaPlantel(supabase, await filtroParaDivision(supabase, actual));

  const pestanas = [
    { id: "yoyo", titulo: "Yo-Yo IR1", columnas: COLUMNAS, filas, archivo: "historial_yoyo", hoja: "Yo-Yo" },
  ];

  return (
    <PantallaPanel titulo="Historial de Resistencia">
      <TablaHistorialPlantel
        descripcion="Todos los Yo-Yo de recuperación intermitente nivel 1. 18.5 = nivel 18, pasada 5. La referencia es la del fútbol juvenil argentino según la posición."
        pestanas={pestanas}
      />
    </PantallaPanel>
  );
}
