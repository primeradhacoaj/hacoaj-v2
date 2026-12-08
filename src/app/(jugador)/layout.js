import Guardia from "@/components/Guardia";
import CompletarDatos from "./_componentes/CompletarDatos";

// Todas las pantallas dentro de (jugador) pasan por este layout: solo entra
// quien inició sesión como jugador. Los paréntesis en el nombre de la carpeta
// no forman parte de la dirección web: /menu, no /(jugador)/menu.
// Si al jugador le falta algún dato obligatorio (fecha de nacimiento, posición o pierna hábil), antes de cualquier
// pantalla ve el formulario "Completá tus datos" (CompletarDatos).
export default function JugadorLayout({ children }) {
  return (
    <Guardia roles={["jugador"]}>
      <CompletarDatos>{children}</CompletarDatos>
    </Guardia>
  );
}
