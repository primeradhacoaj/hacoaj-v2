import localFont from "next/font/local";
import RegistrarServiceWorker from "@/components/RegistrarServiceWorker";
import { SesionProvider } from "@/components/SesionProvider";
import Tracker from "@/components/Tracker";
import "./globals.css";

// Única tipografía de toda la app (Plus Jakarta Sans). Es una fuente variable: sirve todos los
// pesos con un solo archivo. Está guardada en el proyecto (src/fuentes/) en vez de bajarse de
// Google al compilar: así el build no depende de esa conexión (fallaba en GitHub Actions).
const fontSans = localFont({
  src: "../fuentes/plus-jakarta-sans.woff2",
  weight: "200 800",
  variable: "--font-sans",
  display: "swap",
});

export const metadata = {
  title: {
    default: "Hacoaj · Primera D",
    template: "%s · Hacoaj",
  },
  description:
    "Panel de rendimiento del plantel de Primera D del Club Náutico Hacoaj.",
  // Al instalarla en el iPhone: nombre y ícono de la pantalla de inicio, y se abre sin la barra de Safari.
  applicationName: "Primera D Hacoaj",
  appleWebApp: { capable: true, title: "Primera D", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#00296b",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={fontSans.variable}>
      <body>
        <SesionProvider>
          <Tracker />
          <RegistrarServiceWorker />
          {children}
        </SesionProvider>
      </body>
    </html>
  );
}
