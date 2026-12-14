// Planes de entrenamiento disponibles para los jugadores, agrupados en secciones. Los PDF están en
// /public/rutinas. Más adelante esta lista puede salir de la base de datos.
//
// Cada sección: { titulo, planes }. Cada plan: { titulo, descripcion, archivo } (`archivo` = nombre del PDF).
// La pantalla muestra las secciones en este orden y abre en el visor el primer plan de la primera.
export const SECCIONES_RUTINAS = [
  {
    // Agregada el 2026-12-14: plan de fuerza del receso (PF: Daniel Cajarabilla).
    titulo: "Post temporada",
    planes: [
      {
        titulo: "PLAN FUERZA POST TEMPORADA",
        descripcion: "Post temporada 2026/2027 · 3 días de fuerza",
        archivo: "PLAN FUERZA POST TEMPORADA.pdf",
      },
    ],
  },
  {
    titulo: "Planes de entrenamiento",
    planes: [
      {
        titulo: "PLAN POTENCIA TREN INFERIOR",
        descripcion: "Trabajo de potencia para tren inferior",
        archivo: "PLAN POTENCIA TREN INFERIOR.pdf",
      },
      {
        titulo: "PLAN HIPERTROFIA",
        descripcion: "Rutina orientada a hipertrofia",
        archivo: "PLAN HIPERTROFIA.pdf",
      },
      {
        titulo: "PLAN AEROBICO",
        descripcion: "Trabajo aeróbico complementario",
        archivo: "PLAN AEROBICO.pdf",
      },
      {
        // En la v1 esta tarjeta apuntaba a "rutina Fmax TI.pdf", que no existe;
        // el archivo real es este.
        titulo: "PLAN FUERZA MAXIMA TREN INFERIOR",
        descripcion: "Fuerza máxima tren inferior",
        archivo: "PLAN FUERZA MAXIMA TREN INFERIOR.pdf",
      },
    ],
  },
];

// Todos los planes en una sola lista (en el orden de las secciones).
export const RUTINAS = SECCIONES_RUTINAS.flatMap((seccion) => seccion.planes);

// Dirección web de un PDF de /public/rutinas (los nombres llevan espacios).
export function direccionPdf(archivo) {
  return `/rutinas/${encodeURIComponent(archivo)}`;
}
