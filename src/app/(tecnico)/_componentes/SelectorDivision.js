"use client";

import { useTransition } from "react";
import { elegirDivision } from "./accionesDivision";
import styles from "./SelectorDivision.module.css";

// Selector de división (plantel) de la barra superior del panel. Solo aparece si la persona puede mirar más de
// una división (técnico superior, administrador o un técnico con varias). Al elegir, la pantalla se vuelve a
// dibujar con los datos de esa división. `claro`: versión para fondo blanco (encabezado del dashboard).
export default function SelectorDivision({ divisiones, actual, claro = false }) {
  const [cambiando, iniciar] = useTransition();
  if (!actual || divisiones.length < 2) return null;

  return (
    <label className={`${styles.selector} ${claro ? styles.claro : ""}`} data-cambiando={cambiando || undefined}>
      <span className={styles.oculto}>División</span>
      <select
        value={actual.slug}
        disabled={cambiando}
        onChange={(e) => {
          const slug = e.target.value;
          iniciar(() => elegirDivision(slug));
        }}
      >
        {divisiones.map((d) => (
          <option key={d.id} value={d.slug}>
            {d.nombre}
          </option>
        ))}
      </select>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </label>
  );
}
