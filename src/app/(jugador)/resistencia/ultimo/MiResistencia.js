"use client";

import { useEffect, useState } from "react";
import Baldosa, { RejillaBaldosas } from "@/components/Baldosa";
import CommentBox from "@/components/CommentBox";
import FechaTest from "@/components/FechaTest";
import Glosario from "@/components/Glosario";
import InsigniaEstado from "@/components/InsigniaEstado";
import PantallaDatos from "@/components/PantallaDatos";
import SinDatos from "@/components/SinDatos";
import TarjetaJugador from "@/components/TarjetaJugador";
import TituloBloque from "@/components/TituloBloque";
import { useSesion } from "@/components/SesionProvider";
import { obtenerMiResistencia } from "@/lib/data/resistencia";
import { fechaLegible } from "@/lib/fuerza";
import {
  GLOSARIO_RESISTENCIA,
  NOMBRE_TEST,
  clasificar,
  leerResultado,
  pasadaAnterior,
  referenciaDe,
} from "@/lib/resistencia";
import { createClient } from "@/lib/supabase/client";
import { cx } from "@/lib/cx";
import base from "../../fuerza/ultimo/MiFuerza.module.css";
import metricas from "../../fuerza/ultimo/MetricasEjercicio.module.css";
import styles from "./MiResistencia.module.css";

// Último Yo-Yo del jugador, con el mismo diseño que "Mi fuerza": resultado (nivel y pasada), distancia, semáforo según
// su posición, comentario del entrenador y qué significa cada dato.
export default function MiResistencia() {
  const { sesion } = useSesion();
  // fase: "cargando" | "listo" | "error"
  const [estado, setEstado] = useState({ fase: "cargando" });

  useEffect(() => {
    let cancelado = false;
    obtenerMiResistencia(createClient())
      .then((tests) => !cancelado && setEstado({ fase: "listo", tests }))
      .catch((error) => !cancelado && setEstado({ fase: "error", mensaje: error.message }));
    return () => {
      cancelado = true;
    };
  }, [sesion.usuario]);

  return (
    <PantallaDatos volverHref="/resistencia">
      {estado.fase === "cargando" && (
        <div className={base.cargando}>
          <div className={base.spinner} />
          <div className={base.cargandoTexto}>Cargando métricas…</div>
        </div>
      )}
      {estado.fase === "error" && <div className={base.error}>Error: {estado.mensaje}</div>}
      {estado.fase === "listo" && <Contenido sesion={sesion} tests={estado.tests} />}
    </PantallaDatos>
  );
}

function Contenido({ sesion, tests }) {
  const ultimo = tests[0] ?? null;
  const anterior = tests[1] ?? null;
  const partes = ultimo ? leerResultado(ultimo.resultado) : null;
  const semaforo = ultimo ? clasificar(ultimo.resultado, sesion.posicion) : null;
  const referencia = referenciaDe(sesion.posicion);
  const delta = ultimo?.metros != null && anterior?.metros != null ? ultimo.metros - anterior.metros : null;

  return (
    <>
      <TarjetaJugador
        nombre={sesion.nombre}
        foto={sesion.foto}
        subtitulo="Mi resistencia"
        posicion={sesion.posicion}
        piernaHabil={sesion.piernaHabil}
      />

      <TituloBloque color="var(--blue-600)">{NOMBRE_TEST}</TituloBloque>
      <div className={base.ejercicio}>
        {!ultimo ? (
          <SinDatos mensaje="Todavía no tenés registros" icono="corazon" />
        ) : (
          <>
            <RejillaBaldosas>
              <Baldosa valor={partes ? String(partes.nivel) : "--"} etiqueta="Nivel" />
              <Baldosa valor={partes ? String(partes.pasada) : "--"} etiqueta="Pasada" />
              <Baldosa
                variante="destacada"
                valor={ultimo.metros != null ? String(ultimo.metros) : "--"}
                unidad="m"
                etiqueta="Distancia"
                adorno={
                  delta !== null &&
                  delta !== 0 && (
                    <span className={cx(metricas.deltaRm, delta > 0 ? metricas.sube : metricas.baja)}>
                      {delta > 0 ? "+" : ""}
                      {delta} m
                    </span>
                  )
                }
              />
            </RejillaBaldosas>

            <div className={metricas.progreso}>
              <div className={metricas.progresoCabecera}>
                <div className={metricas.progresoTextos}>
                  <div className={metricas.progresoTitulo}>Resultado</div>
                  <div className={metricas.progresoSub}>
                    {referencia ? `Referencia: ${referencia.nombre.toLowerCase()}` : "Sin posición cargada"}
                  </div>
                </div>
                <div className={metricas.progresoNumeros}>
                  <div className={metricas.progresoFila}>
                    <div className={cx(metricas.progresoValor, semaforo && metricas[`c-${semaforo.tono}`])}>
                      {ultimo.resultado}
                    </div>
                  </div>
                </div>
              </div>

              {referencia ? (
                <div className={styles.escala}>
                  <div className={cx(styles.tramo, styles.rojo, semaforo?.tono === "red" && styles.actual)}>
                    <span>Insuficiente</span>
                    <strong>menos de {referencia.aceptable}</strong>
                  </div>
                  <div className={cx(styles.tramo, styles.amarillo, semaforo?.tono === "yellow" && styles.actual)}>
                    <span>Aceptable</span>
                    <strong>
                      {referencia.aceptable} a {pasadaAnterior(referencia.muyBueno)}
                    </strong>
                  </div>
                  <div className={cx(styles.tramo, styles.verde, semaforo?.tono === "green" && styles.actual)}>
                    <span>Muy bueno</span>
                    <strong>{referencia.muyBueno} o más</strong>
                  </div>
                </div>
              ) : (
                <p className={styles.sinPosicion}>
                  Para compararte con la referencia hace falta tu posición. Pedísela al cuerpo técnico.
                </p>
              )}

              {semaforo && (
                <div className={metricas.estado}>
                  <InsigniaEstado tono={semaforo.tono}>{semaforo.texto}</InsigniaEstado>
                </div>
              )}
            </div>

            <FechaTest fecha={fechaLegible(ultimo.fecha)} />
          </>
        )}
      </div>

      <CommentBox titulo="Comentario del entrenador" items={[{ texto: ultimo?.comentario }]} />

      <Glosario items={GLOSARIO_RESISTENCIA} />
    </>
  );
}
