import Guardia from "@/components/Guardia";
import PantallaPanel from "@/components/PantallaPanel";
import { mercadoPagoConfigurado } from "@/lib/mercadoPago";
import { obtenerCobros } from "@/lib/data/cobros";
import { obtenerDivisiones } from "@/lib/data/divisiones";
import { createClient } from "@/lib/supabase/server";
import CobrosPanel from "./CobrosPanel";

export const metadata = {
  title: "Cobros",
};

export default async function CobrosPage() {
  const { actual } = await obtenerDivisiones();
  const { conceptos, pedidos, jugadores: todos } = await obtenerCobros(await createClient(), { divisionId: actual?.id ?? null });
  const jugadores = actual?.esPrueba ? [] : todos; // a la cuenta de prueba no se le cobra

  return (
    <Guardia roles={["administrador"]}>
      <PantallaPanel titulo="Cobros">
        <CobrosPanel
          conceptos={conceptos}
          pedidos={pedidos}
          jugadores={jugadores}
          configurado={mercadoPagoConfigurado()}
        />
      </PantallaPanel>
    </Guardia>
  );
}
