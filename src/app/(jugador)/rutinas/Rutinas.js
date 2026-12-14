"use client";

import { useState } from "react";
import Icono from "@/components/Icono";
import PantallaDatos from "@/components/PantallaDatos";
import { useSesion } from "@/components/SesionProvider";
import TarjetaJugador from "@/components/TarjetaJugador";
import TituloBloque from "@/components/TituloBloque";
import { cx } from "@/lib/cx";
import { RUTINAS, SECCIONES_RUTINAS, direccionPdf } from "@/lib/rutinas";
import styles from "./Rutinas.module.css";

// Rutinas disponibles (diseño y comportamiento de la v1): una sección por grupo de planes (Post temporada, Planes de
// entrenamiento), una tarjeta por plan con "Abrir" y "Descargar", y un visor del PDF elegido debajo de todo.
export default function Rutinas() {
  const { sesion } = useSesion();
  const [elegida, setElegida] = useState(RUTINAS[0].archivo); // archivo del plan que se ve en el visor
  const plan = RUTINAS.find((rutina) => rutina.archivo === elegida);

  return (
    <PantallaDatos volverHref="/fuerza/ultimo" ancho="ancho">
      <TarjetaJugador nombre={sesion.nombre} foto={sesion.foto} subtitulo="Rutinas disponibles" />

      {SECCIONES_RUTINAS.map((seccion) => (
        <section key={seccion.titulo}>
          <TituloBloque color="#c9a83e">{seccion.titulo}</TituloBloque>

          <div className={styles.rejilla}>
            {seccion.planes.map((rutina) => {
              const direccion = direccionPdf(rutina.archivo);
              return (
                // Tocar cualquier parte de la tarjeta la elige (como en la v1)
                <div
                  key={rutina.archivo}
                  className={cx(styles.tarjeta, rutina.archivo === elegida && styles.activa)}
                  onClick={() => setElegida(rutina.archivo)}
                >
                  <button
                    type="button"
                    className={styles.superior}
                    aria-pressed={rutina.archivo === elegida}
                    onClick={() => setElegida(rutina.archivo)}
                  >
                    <span className={styles.icono}>
                      <Icono nombre="documento" tamano={20} />
                    </span>
                    <span className={styles.info}>
                      <span className={styles.titulo}>{rutina.titulo}</span>
                      <span className={styles.descripcion}>{rutina.descripcion}</span>
                    </span>
                  </button>
                  <div className={styles.acciones}>
                    <a
                      href={direccion}
                      target="_blank"
                      rel="noopener"
                      className={cx(styles.boton, styles.principal)}
                      onClick={(e) => e.stopPropagation()}
                    >
                      Abrir
                    </a>
                    <a
                      href={direccion}
                      download
                      className={cx(styles.boton, styles.secundario)}
                      onClick={(e) => e.stopPropagation()}
                    >
                      Descargar
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <div className={styles.visor}>
        <div className={styles.visorTitulo}>{plan.titulo}</div>
        <div className={styles.visorNota}>
          Podés ver el PDF desde esta pantalla. Si el navegador no lo muestra
          correctamente, usá “Abrir” o “Descargar”.
        </div>
        <iframe
          className={styles.pdf}
          src={direccionPdf(plan.archivo)}
          title={`Vista previa: ${plan.titulo}`}
        />
      </div>
    </PantallaDatos>
  );
}
