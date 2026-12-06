"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Alternador from "@/components/Alternador";
import Icono from "@/components/Icono";
import InsigniaEstado from "@/components/InsigniaEstado";
import PantallaDatos from "@/components/PantallaDatos";
import { useSesion } from "@/components/SesionProvider";
import TarjetaJugador from "@/components/TarjetaJugador";
import TituloBloque from "@/components/TituloBloque";
import { obtenerMiResistencia } from "@/lib/data/resistencia";
import { exportarTabla } from "@/lib/exportarEncuestasPlantel";
import { fechaLegible } from "@/lib/fuerza";
import { COLOR_TONO, NOMBRE_TEST, clasificar, zonasEnMetros } from "@/lib/resistencia";
import { createClient } from "@/lib/supabase/client";
import { cx } from "@/lib/cx";
import { useAviso } from "@/lib/useAviso";
import GraficoLinea from "../../fuerza/historial/GraficoLinea";
import estilos from "../../fuerza/historial/HistorialFuerza.module.css";
import tabla from "../../fuerza/historial/TablaHistorial.module.css";

const VISTAS = [
  { valor: "tabla", etiqueta: "📋 Tabla" },
  { valor: "graficos", etiqueta: "📊 Gráficos" },
];

// Historial de Yo-Yo del jugador (mismo diseño que el historial de fuerza): todos sus tests en tabla o en un gráfico
// de la distancia, con las bandas de su referencia, y exportación a Excel.
export default function HistorialResistencia() {
  const { sesion } = useSesion();
  // fase: "cargando" | "listo" | "error"
  const [estado, setEstado] = useState({ fase: "cargando" });
  const [vista, setVista] = useState("tabla");
  const [exportando, setExportando] = useState(false);
  const detalle = useAviso(2500);

  useEffect(() => {
    let cancelado = false;
    obtenerMiResistencia(createClient())
      .then((tests) => !cancelado && setEstado({ fase: "listo", tests }))
      .catch((error) => !cancelado && setEstado({ fase: "error", mensaje: error.message }));
    return () => {
      cancelado = true;
    };
  }, [sesion.usuario]);

  const conEstado =
    estado.fase === "listo"
      ? estado.tests.map((t) => ({ ...t, semaforo: clasificar(t.resultado, sesion.posicion) }))
      : [];

  async function exportar() {
    setExportando(true);
    try {
      await exportarTabla(
        conEstado.map((t) => ({ ...t, estado: t.semaforo?.texto ?? "Sin posición" })),
        [
          ["fecha", "Fecha"],
          ["resultado", "Resultado (nivel.pasada)"],
          ["metros", "Distancia (m)"],
          ["estado", "Referencia"],
        ],
        `historial_yoyo_${sesion.usuario}`,
        "Yo-Yo",
      );
    } finally {
      setExportando(false);
    }
  }

  // Color del punto del gráfico según la referencia de su posición.
  const colorPunto = (metros) => {
    const t = conEstado.find((x) => x.metros === metros);
    return t?.semaforo ? COLOR_TONO[t.semaforo.tono] : "#00296b";
  };

  return (
    <PantallaDatos volverHref="/resistencia">
      <TarjetaJugador
        nombre={sesion.nombre}
        foto={sesion.foto}
        subtitulo="Historial de resistencia"
        posicion={sesion.posicion}
        piernaHabil={sesion.piernaHabil}
      />

      <Alternador opciones={VISTAS} valor={vista} alCambiar={setVista} />

      {estado.fase === "cargando" && (
        <div className={estilos.cargando}>
          <div>⏳</div>
          <div className={estilos.cargandoTexto}>Cargando historial…</div>
        </div>
      )}

      {estado.fase === "error" && <div className={estilos.error}>Error: {estado.mensaje}</div>}

      {estado.fase === "listo" && (
        <>
          <TituloBloque color="var(--blue-600)" arriba={24}>
            {NOMBRE_TEST}
          </TituloBloque>

          {vista === "tabla" ? (
            <div className={tabla.tarjeta}>
              <table className={tabla.tabla}>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Resultado</th>
                    <th>Distancia</th>
                    <th>Referencia</th>
                  </tr>
                </thead>
                <tbody>
                  {conEstado.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={tabla.vacio}>
                        Sin registros
                      </td>
                    </tr>
                  ) : (
                    conEstado.map((t) => (
                      <tr key={t.fechaIso}>
                        <td>{fechaLegible(t.fecha) || "—"}</td>
                        <td className={tabla.destacado}>{t.resultado}</td>
                        <td>{t.metros != null ? `${t.metros} m` : "—"}</td>
                        <td>
                          {t.semaforo ? (
                            <InsigniaEstado tono={t.semaforo.tono}>{t.semaforo.texto}</InsigniaEstado>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={cx(estilos.tarjeta, estilos.tarjetaAngosta)}>
              <div className={estilos.leyenda}>
                <span style={{ color: COLOR_TONO.green }}>● Muy bueno</span>
                <span style={{ color: COLOR_TONO.yellow }}>● Aceptable</span>
                <span style={{ color: COLOR_TONO.red }}>● Insuficiente</span>
              </div>
              <GraficoLinea
                registros={conEstado}
                campoFecha="fecha"
                campoValor="metros"
                decimales={0}
                unidad="m"
                colorLinea="#00296b"
                colorPunto={colorPunto}
                zonas={zonasEnMetros(sesion.posicion)}
                extras={[{ campo: "resultado", etiqueta: "Resultado", decimales: 1 }]}
                alSeleccionar={(lineas) => detalle.mostrar(lineas.join("\n"))}
              />
            </div>
          )}

          {conEstado.length > 0 && (
            <div className={estilos.exportar}>
              <button type="button" className={estilos.botonExportar} onClick={exportar} disabled={exportando}>
                <Icono nombre="descargar" tamano={14} strokeWidth={2} />
                {exportando ? "Exportando…" : "Exportar historial"}
              </button>
            </div>
          )}
        </>
      )}

      <div className={estilos.volverContenedor}>
        <Link href="/resistencia" className={estilos.volver}>
          ← Volver a resistencia
        </Link>
      </div>

      <div
        className={cx(estilos.globito, detalle.visible && estilos.globitoVisible)}
        role="status"
        aria-live="polite"
      >
        {detalle.mensaje}
      </div>
    </PantallaDatos>
  );
}
