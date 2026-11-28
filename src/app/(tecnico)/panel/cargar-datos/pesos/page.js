import { obtenerJugadoresParaCargar } from "@/lib/data/cargarDatos";
import { obtenerDivisiones } from "@/lib/data/divisiones";
import { createClient } from "@/lib/supabase/server";
import CabeceraCarga from "../_componentes/CabeceraCarga";
import styles from "../CargarDatos.module.css";
import CargarPesos from "./CargarPesos";

export const metadata = {
  title: "Cargar pesos",
};

export default async function CargarPesosPage() {
  const { actual, veTodas } = await obtenerDivisiones();
  // En la división Prueba (cuenta de prueba del club) no se cargan datos reales.
  const jugadores = actual?.esPrueba
    ? []
    : await obtenerJugadoresParaCargar(await createClient(), {
        divisionId: actual?.id ?? null,
        incluirInactivos: veTodas,
      });
  return (
    <>
      <CabeceraCarga
        volverHref="/panel/cargar-datos"
        volverTexto="Volver a Cargar datos"
        titulo="Cargar"
        resaltado="Pesos"
        texto="Registrá los pesajes de cada jugador."
        chica
      />
      <div className={styles.contenidoCarga}>
        <CargarPesos jugadores={jugadores} divisionId={actual?.id ?? null} />
      </div>
    </>
  );
}
