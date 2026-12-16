"use client";

import { useRef, useState } from "react";
import Aviso from "@/components/Aviso";
import Button from "@/components/Button";
import { useSesion } from "@/components/SesionProvider";
import { cambiarMiFoto, quitarMiFoto } from "@/lib/data/miFoto";
import { iniciales } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/client";
import { useAviso } from "@/lib/useAviso";
import styles from "./FormularioFoto.module.css";

// Para que cada persona cambie o saque su propia foto de perfil. Lo usan Ajustes del jugador (Mi foto) y
// Configuración del panel (Cuenta). Al terminar, recarga la sesión para que la foto nueva se vea en toda la app.
export default function FormularioFoto() {
  const { sesion, recargar } = useSesion();
  const aviso = useAviso();
  const elegir = useRef(null);
  const [trabajando, setTrabajando] = useState(false);

  async function hacer(accion, mensajeExito) {
    setTrabajando(true);
    const resultado = await accion(createClient(), sesion.id);
    if (resultado.ok) await recargar();
    setTrabajando(false);
    aviso.mostrar(resultado.ok ? mensajeExito : resultado.error, resultado.ok ? "exito" : "error");
  }

  function alElegir(e) {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // así se puede volver a elegir el mismo archivo
    if (!archivo) return;
    if (!archivo.type.startsWith("image/")) {
      aviso.mostrar("Elegí una imagen (foto)", "error");
      return;
    }
    hacer((supabase, id) => cambiarMiFoto(supabase, id, archivo), "Foto actualizada");
  }

  return (
    <div className={styles.contenedor}>
      <div className={styles.foto}>
        <span className={styles.iniciales}>{iniciales(sesion.nombre)}</span>
        {sesion.foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sesion.foto} alt="Tu foto de perfil" className={styles.imagen} />
        )}
      </div>
      <p className={styles.nota}>Usá una foto tuya, de frente y con buena luz. La ven el cuerpo técnico y tus compañeros.</p>

      <input ref={elegir} type="file" accept="image/*" onChange={alElegir} hidden />
      <div className={styles.botones}>
        <Button bloque disabled={trabajando} onClick={() => elegir.current?.click()}>
          {trabajando ? "Guardando..." : sesion.foto ? "Cambiar foto" : "Elegir foto"}
        </Button>
        {sesion.foto && (
          <Button variante="secundario" bloque disabled={trabajando} onClick={() => hacer(quitarMiFoto, "Foto quitada")}>
            Quitar foto
          </Button>
        )}
      </div>

      <Aviso mensaje={aviso.mensaje} tipo={aviso.tipo} visible={aviso.visible} />
    </div>
  );
}
