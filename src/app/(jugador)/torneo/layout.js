"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSesion } from "@/components/SesionProvider";
import { juegaPromocional } from "@/lib/menus";
import styles from "@/components/Guardia.module.css";

// Las pantallas del Torneo (Promocional 2026) son de Primera D: un jugador de otra división no las ve en su menú, y si
// entra escribiendo la dirección vuelve al menú. (El layout de (jugador) ya garantiza que hay sesión de jugador.)
export default function TorneoLayout({ children }) {
  const { sesion } = useSesion();
  const router = useRouter();
  const permitido = juegaPromocional(sesion?.divisiones);

  useEffect(() => {
    if (sesion && !permitido) router.replace("/menu");
  }, [sesion, permitido, router]);

  if (!permitido) {
    return (
      <p className={styles.mensaje} role="status">
        Cargando…
      </p>
    );
  }
  return children;
}
