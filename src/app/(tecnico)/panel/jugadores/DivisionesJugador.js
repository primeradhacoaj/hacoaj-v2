"use client";

import { useState } from "react";
import { agregarADivision, sacarDeDivision } from "@/lib/data/moverIntegrantes";
import { diaArgentina } from "@/lib/periodos";
import { createClient } from "@/lib/supabase/client";
import fichaStyles from "./FichaJugador.module.css";
import styles from "./DivisionesJugador.module.css";

const ROLES_CON_DIVISION = ["jugador", "staff", "tecnico"];

// "2026-03-01" -> "01/03/2026"
const fecha = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

// Pestaña "Divisiones" de la ficha: en qué divisiones está y estuvo la persona (un período por fila) y, para el
// técnico superior y el administrador (`puedeMover`), sumarla a una división o sacarla, con la fecha.
//
// Props:
//   jugador      la persona (con `divisiones`: [{ divisionId, nombre, desde, hasta }])
//   divisiones   las divisiones que quien mira puede usar ([{ id, nombre }])
//   puedeMover   técnico superior o administrador
//   alCambiar    (texto) => void, después de un cambio guardado
export default function DivisionesJugador({ jugador, divisiones, puedeMover, alCambiar }) {
  const hoy = diaArgentina(new Date());
  const abiertas = jugador.divisiones.filter((d) => !d.hasta);
  const disponibles = divisiones.filter((d) => !abiertas.some((a) => a.divisionId === d.id));
  const tieneDivision = ROLES_CON_DIVISION.includes(jugador.rol_jugador);

  const [nueva, setNueva] = useState("");
  const [desde, setDesde] = useState(hoy);
  const [saliendo, setSaliendo] = useState(null); // divisionId que se está por sacar
  const [hasta, setHasta] = useState(hoy);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function agregar() {
    if (!nueva) return setError("Elegí una división");
    setGuardando(true);
    setError("");
    const r = await agregarADivision(createClient(), { perfilId: jugador.jugador_id, divisionId: nueva, desde });
    setGuardando(false);
    if (!r.ok) return setError(r.error);
    const nombre = divisiones.find((d) => d.id === nueva)?.nombre ?? "la división";
    setNueva("");
    alCambiar(`${jugador.nombre} se sumó a ${nombre}`);
  }

  async function sacar(divisionId, nombre) {
    setGuardando(true);
    setError("");
    const r = await sacarDeDivision(createClient(), { perfilId: jugador.jugador_id, divisionId, hasta });
    setGuardando(false);
    if (!r.ok) return setError(r.error);
    setSaliendo(null);
    alCambiar(`${jugador.nombre} salió de ${nombre}`);
  }

  const periodos = [...jugador.divisiones].sort((a, b) => (b.desde < a.desde ? -1 : b.desde > a.desde ? 1 : 0));

  return (
    <div>
      {!tieneDivision && (
        <p className={styles.nota}>El técnico superior y el administrador no pertenecen a ninguna división: ven todas.</p>
      )}

      {tieneDivision && (
        <div className={fichaStyles.seccionHistorial}>
          <div className={fichaStyles.tablaContenedor}>
            <table>
              <thead>
                <tr>
                  <th>División</th>
                  <th>Desde</th>
                  <th>Hasta</th>
                  {puedeMover && <th aria-label="Acciones" />}
                </tr>
              </thead>
              <tbody>
                {periodos.length === 0 && (
                  <tr>
                    <td colSpan={puedeMover ? 4 : 3} className={fichaStyles.sinRegistros}>
                      No está en ninguna división
                    </td>
                  </tr>
                )}
                {periodos.map((d) => (
                  <tr key={`${d.divisionId}-${d.desde}`}>
                    <td>{d.nombre}</td>
                    <td>{fecha(d.desde)}</td>
                    <td>{d.hasta ? fecha(d.hasta) : <span className={styles.actual}>Actual</span>}</td>
                    {puedeMover && (
                      <td className={styles.celdaAccion}>
                        {!d.hasta && saliendo !== d.divisionId && (
                          <button
                            type="button"
                            className={styles.botonSacar}
                            onClick={() => {
                              setSaliendo(d.divisionId);
                              setHasta(hoy);
                              setError("");
                            }}
                          >
                            Sacar
                          </button>
                        )}
                        {!d.hasta && saliendo === d.divisionId && (
                          <span className={styles.confirmar}>
                            <label>
                              <span className={styles.oculto}>Fecha de salida</span>
                              <input type="date" value={hasta} min={d.desde} onChange={(e) => setHasta(e.target.value)} />
                            </label>
                            <button
                              type="button"
                              className={styles.botonSacar}
                              disabled={guardando}
                              onClick={() => sacar(d.divisionId, d.nombre)}
                            >
                              Confirmar
                            </button>
                            <button type="button" className={styles.botonCancelar} onClick={() => setSaliendo(null)}>
                              Cancelar
                            </button>
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.ayuda}>
            &quot;Hasta&quot; es el día en que dejó de estar. Sin ninguna división actual, figura como inactivo. Sus
            mediciones siguen siendo suyas aunque cambie de división.
          </p>
        </div>
      )}

      {tieneDivision && puedeMover && (
        <div className={styles.agregar}>
          <div className={styles.tituloAgregar}>Agregar a una división</div>
          {disponibles.length === 0 ? (
            <p className={styles.nota}>Ya está en todas las divisiones disponibles.</p>
          ) : (
            <div className={styles.fila}>
              <label className={styles.campo}>
                <span>División</span>
                <select value={nueva} onChange={(e) => setNueva(e.target.value)}>
                  <option value="">Elegir…</option>
                  {disponibles.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.campo}>
                <span>Desde</span>
                <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
              </label>
              <button type="button" className={styles.botonAgregar} disabled={guardando} onClick={agregar}>
                Agregar
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
