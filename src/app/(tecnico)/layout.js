import localFont from "next/font/local";
import Guardia from "@/components/Guardia";
import { obtenerDivisiones } from "@/lib/data/divisiones";
import BarraPanel from "./_componentes/BarraPanel";
import styles from "./layout.module.css";

// Las tipografías del panel técnico (DM Sans y Playfair Display) se cargan solo acá: el
// resto de la app usa una única tipografía. Archivos en src/fuentes/ (ver src/app/layout.js).
const dmSans = localFont({
  src: "../../fuentes/dm-sans.woff2",
  weight: "100 1000",
  variable: "--font-dm-sans",
  display: "swap",
});

const playfair = localFont({
  src: "../../fuentes/playfair-display.woff2",
  weight: "400 900",
  variable: "--font-playfair",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

// Todas las pantallas dentro de (tecnico) comparten este layout: solo entran
// técnico, técnico superior y administrador, y casi todas llevan la barra superior del panel
// (cuál, lo decide `BarraPanel` según la pantalla). Acá se resuelve qué divisiones puede mirar la persona y cuál
// eligió, para el selector de la barra.
export default async function TecnicoLayout({ children }) {
  const { divisiones, actual } = await obtenerDivisiones();
  return (
    <div className={`${dmSans.variable} ${playfair.variable} ${styles.zona}`}>
      <Guardia roles={["tecnico", "tecnico_superior", "administrador"]}>
        <BarraPanel divisiones={divisiones} actual={actual} />
        {children}
      </Guardia>
    </div>
  );
}
