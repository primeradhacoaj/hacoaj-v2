// Manifiesto de la app instalable (PWA): nombre, ícono y colores con los que aparece en la pantalla de inicio.
export default function manifest() {
  return {
    name: "Hacoaj Fútbol",
    short_name: "Hacoaj Fútbol",
    description: "Todos tus datos condicionales en un solo lugar: los planteles de fútbol del Club Náutico Hacoaj.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8f9fa",
    theme_color: "#00296b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
