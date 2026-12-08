import localFont from "next/font/local";

// El dashboard de análisis usa la tipografía Inter (distinta del resto del panel técnico):
// se carga solo para esta pantalla. Archivo en src/fuentes/ (ver src/app/layout.js).
const inter = localFont({
  src: "../../../../fuentes/inter.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

export default function AnalisisLayout({ children }) {
  return <div className={inter.variable}>{children}</div>;
}
