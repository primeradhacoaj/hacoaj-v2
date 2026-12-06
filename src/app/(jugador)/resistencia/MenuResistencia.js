"use client";

import SubmenuMedicion from "@/components/SubmenuMedicion";

// Silueta de un pulso cardíaco, de fondo en el encabezado (mismo lugar que la barra con pesas de "Mi fuerza").
const PULSO = (
  <svg viewBox="0 0 200 100" aria-hidden="true">
    <polyline
      points="0,55 45,55 60,55 72,25 86,82 100,40 110,55 150,55 162,38 172,55 200,55"
      fill="none"
      stroke="#fff"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// Submenú "Mi resistencia" (igual que "Mi fuerza"): elegir entre el último registro y el historial.
export default function MenuResistencia() {
  return (
    <SubmenuMedicion
      seccion="Sección · Resistencia"
      titulo="Mi resistencia"
      subtitulo="Yo-Yo de recuperación intermitente"
      decoracion={PULSO}
      iconoPildora="corazon"
      textoPildora="Resistencia"
      ultimoHref="/resistencia/ultimo"
      historialHref="/resistencia/historial"
      historialDescripcion="Todos tus Yo-Yo"
    />
  );
}
