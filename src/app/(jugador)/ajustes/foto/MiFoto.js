"use client";

import FormularioFoto from "@/components/FormularioFoto";
import PantallaDatos from "@/components/PantallaDatos";
import { useSesion } from "@/components/SesionProvider";
import TarjetaJugador from "@/components/TarjetaJugador";
import TituloBloque from "@/components/TituloBloque";
import styles from "../contrasena/CambiarContrasena.module.css";

// Ajustes → Mi foto: el jugador cambia o saca su foto de perfil (mismo diseño que Cambiar contraseña).
export default function MiFoto() {
  const { sesion } = useSesion();

  return (
    <PantallaDatos volverHref="/menu" ancho="angosto">
      <TarjetaJugador nombre={sesion.nombre} foto={sesion.foto} subtitulo="Mi foto" />
      <TituloBloque color="#c9a83e">Tu foto de perfil</TituloBloque>
      <div className={styles.tarjeta}>
        <FormularioFoto />
      </div>
    </PantallaDatos>
  );
}
