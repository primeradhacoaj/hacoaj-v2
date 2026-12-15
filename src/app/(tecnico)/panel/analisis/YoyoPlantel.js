"use client";

import { useRef, useState } from "react";
import { conteoEstadosYoyo, evolucionPorFecha, fechaCortaADate, nombreCorto, resumenYoyo } from "@/lib/analisisPlantel";
import { cx } from "@/lib/cx";
import { COLOR_TONO, distancia, referenciaDe } from "@/lib/resistencia";
import FiltrosPlantel, { FILTROS_VACIOS, aplicarFiltros } from "./FiltrosPlantel";
import { EvolucionJugador, EvolucionPlantel } from "./Graficos";
import styles from "./Metricas.module.css";
import { Avatar, Tendencia, Th, useOrden } from "./Piezas";

const VERDE = "#0e8a4f"; // color de la pestaña (el de Resistencia en el menú del panel)
const GRIS = "#94a3b8";
const metros = (v) => (v != null ? `${Math.round(v)}` : "—");
const promedio = (valores) => (valores.length ? valores.reduce((s, v) => s + v, 0) / valores.length : null);

const COLOR_POSICION = { Arquero: "#3b82f6", Central: "#00296b", Lateral: "#ed0992", Volante: "#0e8a4f", Delantero: "#c2410c" };
const ORDEN_POSICIONES = ["Arquero", "Central", "Lateral", "Volante", "Delantero"];
const ESTADOS = [
  { texto: "Muy bueno", color: COLOR_TONO.green },
  { texto: "Aceptable", color: COLOR_TONO.yellow },
  { texto: "Insuficiente", color: COLOR_TONO.red },
  { texto: "Sin posición", color: GRIS },
  { texto: "Sin test", color: "#cbd5e1" },
];

// Distancia promedio del último Yo-Yo por posición, con la referencia de esa posición (para comparar).
function porPosicion(resumenes) {
  const grupos = new Map();
  for (const r of resumenes) {
    if (r.metros == null || !r.posicion) continue;
    grupos.set(r.posicion, [...(grupos.get(r.posicion) ?? []), r.metros]);
  }
  const posiciones = [
    ...ORDEN_POSICIONES.filter((p) => grupos.has(p)),
    ...[...grupos.keys()].filter((p) => !ORDEN_POSICIONES.includes(p)),
  ];
  return posiciones.map((p) => {
    const valores = grupos.get(p);
    const referencia = referenciaDe(p);
    return {
      posicion: p,
      promedio: promedio(valores),
      minimo: Math.min(...valores),
      maximo: Math.max(...valores),
      cantidad: valores.length,
      aceptable: referencia ? distancia(referencia.aceptable) : null,
      color: COLOR_POSICION[p] ?? "#666",
    };
  });
}

// Pastilla de color con el estado del último test contra la referencia.
function Estado({ tono, texto }) {
  if (!texto) return "—";
  const color = tono ? COLOR_TONO[tono] : GRIS;
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 600,
        color,
        background: `${color}1a`,
        whiteSpace: "nowrap",
      }}
    >
      {texto}
    </span>
  );
}

// Pestaña "Yo-Yo" del dashboard: el Yo-Yo de recuperación intermitente nivel 1 del plantel, con el mismo esquema que
// Composición corporal (KPIs, filtros, ficha del jugador, gráficos, ranking, por posición y tabla). Cada jugador cuenta
// con su ÚLTIMO test, comparado con la referencia de su posición (`src/lib/resistencia.js`).
export default function YoyoPlantel({ jugadores, posiciones }) {
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [elegido, setElegido] = useState(null);
  const detalleRef = useRef(null);
  const orden = useOrden("nombre", ["fecha"]);

  const filtrados = aplicarFiltros(jugadores, filtros);
  const total = filtrados.length;
  const resumenes = filtrados.map(resumenYoyo);
  const conTest = resumenes.filter((r) => r.metros != null);
  const distancias = conTest.map((r) => r.metros);
  const conteo = conteoEstadosYoyo(resumenes);
  const conReferencia = conteo["Muy bueno"] + conteo.Aceptable + conteo.Insuficiente;
  const llegan = conteo["Muy bueno"] + conteo.Aceptable;
  const ultimaFecha = conTest
    .map((r) => r.fecha)
    .sort((a, b) => (fechaCortaADate(b) ?? 0) - (fechaCortaADate(a) ?? 0))[0];

  const ranking = [...conTest].sort((a, b) => b.metros - a.metros);
  const maximoRanking = ranking.length ? ranking[0].metros : 1;
  const maximoEstados = Math.max(1, ...ESTADOS.map((e) => conteo[e.texto]));

  const filas = orden.ordenar(resumenes);
  const jugadorElegido = elegido ? jugadores.find((j) => j.nombre === elegido) : null;

  const elegir = (nombre) => {
    const nuevo = elegido === nombre ? null : nombre;
    setElegido(nuevo);
    if (nuevo) setTimeout(() => detalleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  return (
    <div style={{ "--acento": VERDE, "--acento-detalle": VERDE, "--fila-elegida": "rgba(14,138,79,.06)" }}>
      <div className={styles.kpis3}>
        <div className={styles.kpi}>
          <div className={styles.kpiEtiqueta}>Distancia promedio</div>
          <div className={styles.kpiValor}>
            {metros(promedio(distancias))}
            <span className={styles.kpiUnidad}>m</span>
          </div>
          <div className={styles.kpiPie}>
            Último test de cada uno · {conTest.length}/{total} con test
            {distancias.length > 0 && ` · Rango: ${metros(Math.min(...distancias))} – ${metros(Math.max(...distancias))}`}
          </div>
        </div>
        <div className={styles.kpi}>
          <div className={styles.kpiEtiqueta}>Llegan a la referencia</div>
          <div className={styles.kpiValor}>
            {llegan}
            <span className={styles.kpiUnidad}>/ {conReferencia}</span>
          </div>
          <div className={styles.kpiPie}>
            Muy bueno {conteo["Muy bueno"]} · Aceptable {conteo.Aceptable} · Insuficiente {conteo.Insuficiente}
          </div>
        </div>
        <div className={styles.kpi}>
          <div className={styles.kpiEtiqueta}>Último testeo</div>
          <div className={styles.kpiValor} style={{ fontSize: 22 }}>
            {ultimaFecha ?? "—"}
          </div>
          <div className={styles.kpiPie}>
            {conteo["Sin test"]} sin test · {conteo["Sin posición"]} sin posición (no se comparan)
          </div>
        </div>
      </div>

      <FiltrosPlantel
        filtros={filtros}
        setFiltros={setFiltros}
        abierto={filtrosAbiertos}
        onAlternar={() => setFiltrosAbiertos((a) => !a)}
        jugadores={jugadores}
        posiciones={posiciones}
      />

      {jugadorElegido && (
        <div ref={detalleRef}>
          <DetalleJugador jugador={jugadorElegido} onCerrar={() => setElegido(null)} />
        </div>
      )}

      <div className={styles.dosColumnas}>
        <div className={styles.card}>
          <div className={styles.cardTitulo}>Evolución de la distancia promedio</div>
          <div className={styles.cardSub} style={{ marginBottom: 12 }}>
            Promedio del plantel en cada fecha de testeo
          </div>
          <EvolucionPlantel
            puntos={evolucionPorFecha(filtrados, "yoyo", "metros")}
            color={VERDE}
            etiqueta="Distancia prom (m)"
            decimales={0}
            textoVacio="Hace falta más de una fecha de testeo para ver la evolución"
          />
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitulo}>Estado según la referencia</div>
          <div className={styles.cardSub} style={{ marginBottom: 12 }}>
            Último test de cada jugador contra la referencia de su posición
          </div>
          {ESTADOS.map((e) => (
            <div key={e.texto} className={styles.filaPosicion} title={`${e.texto}: ${conteo[e.texto]} jugadores`}>
              <span className={styles.nombrePosicion}>{e.texto}</span>
              <div className={styles.barraPosicionFondo}>
                <div
                  className={styles.barra}
                  style={{ width: `${(conteo[e.texto] / maximoEstados) * 100}%`, background: e.color, opacity: 0.8 }}
                />
              </div>
              <span className={styles.valorPosicion}>{conteo[e.texto]}</span>
              <span className={styles.cantidadPosicion}>
                {total ? `${Math.round((conteo[e.texto] / total) * 100)}%` : ""}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.dosColumnas}>
        <div className={styles.card}>
          <div className={styles.cardTitulo}>Ranking de distancia</div>
          <div className={styles.cardSub} style={{ marginBottom: 12 }}>
            Mayor es mejor · color según la referencia de su posición · click para ver detalle
          </div>
          <div className={styles.scrollRanking}>
            {ranking.length === 0 ? (
              <div className={styles.sinDatos}>Sin datos</div>
            ) : (
              ranking.map((r, i) => (
                <button
                  key={r.nombre}
                  type="button"
                  className={styles.filaRanking}
                  onClick={() => elegir(r.nombre)}
                  title={`${r.nombre}\n${r.resultado} · ${metros(r.metros)} m · ${r.estado}`}
                >
                  <span className={styles.puesto}>{i + 1}</span>
                  <span className={styles.nombreRanking}>{nombreCorto(r.nombre)}</span>
                  <span className={styles.posicionRanking}>{r.posicion || ""}</span>
                  <div className={styles.barraFondo}>
                    <div
                      className={styles.barra}
                      style={{
                        width: `${(r.metros / maximoRanking) * 100}%`,
                        background: r.tono ? COLOR_TONO[r.tono] : GRIS,
                        opacity: 0.75,
                      }}
                    />
                  </div>
                  <span className={styles.valorRanking}>{metros(r.metros)}</span>
                </button>
              ))
            )}
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardTitulo}>Distancia por posición</div>
          <div className={styles.cardSub} style={{ marginBottom: 12 }}>
            Promedio del último test · la rayita marca el mínimo para &quot;Aceptable&quot;
          </div>
          <BarrasPorPosicion grupos={porPosicion(resumenes)} />
        </div>
      </div>

      <div className={styles.tblWrap}>
        <div className={styles.tblCabecera}>
          <div>
            <div className={styles.cardTitulo}>Detalle del plantel</div>
            <div className={styles.cardSub}>
              {total} jugadores · resultado = nivel.pasada (18.5 = nivel 18, pasada 5) · click en fila para detalle
            </div>
          </div>
        </div>
        <div className={styles.scrollX}>
          <table className={styles.tabla} style={{ minWidth: "100%" }}>
            <thead>
              <tr>
                <Th orden={orden} columna="nombre" className={styles.izq} style={{ minWidth: 120 }}>
                  Jugador
                </Th>
                <Th orden={orden} columna="posicion" className={styles.izq} style={{ minWidth: 50 }}>
                  Pos
                </Th>
                <Th orden={orden} columna="fecha" className={styles.izq} style={{ minWidth: 72 }}>
                  Fecha
                </Th>
                <th className={styles.der} style={{ minWidth: 55 }}>
                  Resultado
                </th>
                <Th orden={orden} columna="metros" className={cx(styles.der, styles.fuerte)} style={{ minWidth: 60 }}>
                  Distancia
                </Th>
                <Th orden={orden} columna="deltaMetros" className={styles.der} style={{ minWidth: 55 }}>
                  Δ m
                </Th>
                <Th orden={orden} columna="mejorMetros" className={styles.der} style={{ minWidth: 55 }}>
                  Mejor
                </Th>
                <Th orden={orden} columna="referencia" className={styles.der} style={{ minWidth: 80 }}>
                  Ref. (Acep. / M. bueno)
                </Th>
                <Th orden={orden} columna="estado" className={styles.izq} style={{ minWidth: 80 }}>
                  Estado
                </Th>
                <Th orden={orden} columna="cantidad" className={styles.der} style={{ minWidth: 40 }}>
                  Tests
                </Th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.nombre} className={cx(styles.fila, elegido === f.nombre && styles.filaElegida)} onClick={() => elegir(f.nombre)}>
                  <td>
                    <div className={styles.celdaJugador}>
                      <Avatar nombre={f.nombre} tamano={24} />
                      <span className={styles.nombreJugador}>{f.nombre}</span>
                    </div>
                  </td>
                  <td>{f.posicion || "—"}</td>
                  <td className={styles.fechaGris}>{f.fecha ?? "—"}</td>
                  <td className={styles.der}>{f.resultado ?? "—"}</td>
                  <td className={cx(styles.der, styles.fuerte)}>{metros(f.metros)}</td>
                  <td className={styles.der}>{f.deltaMetros != null ? <Tendencia valor={f.deltaMetros} decimales={0} /> : "—"}</td>
                  <td className={styles.der}>{f.mejorResultado ?? "—"}</td>
                  <td className={styles.der}>{f.referencia ?? "—"}</td>
                  <td>
                    <Estado tono={f.tono} texto={f.estado} />
                  </td>
                  <td className={styles.der}>{f.cantidad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={styles.tblPie}>{total} jugadores</div>
      </div>
    </div>
  );
}

function BarrasPorPosicion({ grupos }) {
  if (!grupos.length) return <div className={styles.sinDatos}>Sin datos</div>;
  const maximo = Math.max(...grupos.map((g) => Math.max(g.maximo, g.aceptable ?? 0)));
  return grupos.map((g) => (
    <div
      key={g.posicion}
      className={styles.filaPosicion}
      title={`${g.posicion}\nPromedio: ${metros(g.promedio)} m\nRango: ${metros(g.minimo)} – ${metros(g.maximo)} m${
        g.aceptable != null ? `\nAceptable desde: ${g.aceptable} m` : ""
      }\nJugadores: ${g.cantidad}`}
    >
      <span className={styles.nombrePosicion}>{g.posicion}</span>
      <div className={styles.barraPosicionFondo} style={{ position: "relative" }}>
        <div className={styles.barra} style={{ width: `${(g.promedio / maximo) * 100}%`, background: g.color, opacity: 0.65 }} />
        {g.aceptable != null && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              top: -2,
              bottom: -2,
              left: `${(g.aceptable / maximo) * 100}%`,
              width: 2,
              background: "rgba(0,0,0,.55)",
            }}
          />
        )}
      </div>
      <span className={styles.valorPosicion}>{metros(g.promedio)} m</span>
      <span className={styles.cantidadPosicion}>n={g.cantidad}</span>
    </div>
  ));
}

// Ficha del jugador elegido: último resultado y distancia, su mejor marca, la referencia de su posición, la evolución
// de la distancia y el historial de tests.
function DetalleJugador({ jugador, onCerrar }) {
  const r = resumenYoyo(jugador);
  const referencia = referenciaDe(jugador.posicion);
  const tests = jugador.yoyo || [];
  const cifra = (rotulo, valor, color, extra) => (
    <div>
      <div className={styles.rotuloCifra}>{rotulo}</div>
      <div className={styles.valorCifra} style={{ color }}>
        {valor}
        {extra}
      </div>
    </div>
  );

  return (
    <div className={cx(styles.card, styles.detalle)}>
      <button type="button" className={styles.cerrar} onClick={onCerrar} title="Cerrar" aria-label="Cerrar">
        ✕
      </button>
      <div className={styles.cabeceraDetalle}>
        <Avatar nombre={jugador.nombre} tamano={40} />
        <div>
          <div className={styles.nombreDetalle}>{jugador.nombre}</div>
          <div className={styles.metaDetalle}>
            {jugador.posicion || "Sin posición"} · {jugador.edad != null ? `${jugador.edad} años` : ""} · {jugador.piernaHabil || ""}
          </div>
        </div>
        <div className={styles.cifras}>
          {cifra(
            "Último resultado",
            r.resultado ?? "—",
            VERDE,
            r.metros != null && <span className={styles.unidadCifra}> · {metros(r.metros)} m</span>,
          )}
          {cifra(
            "Vs. anterior",
            r.deltaMetros != null ? `${r.deltaMetros > 0 ? "+" : ""}${metros(r.deltaMetros)}` : "—",
            r.deltaMetros > 0 ? COLOR_TONO.green : r.deltaMetros < 0 ? COLOR_TONO.red : "rgba(0,0,0,.55)",
            r.deltaMetros != null && <span className={styles.unidadCifra}> m</span>,
          )}
          {cifra("Mejor marca", r.mejorResultado ?? "—", "rgba(0,0,0,.7)")}
          {cifra("Estado", <Estado tono={r.tono} texto={r.estado} />, "inherit")}
        </div>
      </div>
      {referencia && (
        <div className={styles.notaChica} style={{ marginBottom: 12 }}>
          Referencia {referencia.nombre}: Aceptable desde {referencia.aceptable} ({distancia(referencia.aceptable)} m) · Muy
          bueno desde {referencia.muyBueno} ({distancia(referencia.muyBueno)} m)
        </div>
      )}
      <div className={styles.dosColumnas} style={{ marginBottom: 0 }}>
        <div>
          <div className={styles.tituloChico}>Evolución de la distancia</div>
          <EvolucionJugador
            series={[{ nombre: "Distancia", color: VERDE, puntos: tests.map((t) => ({ fecha: t.fecha, valor: t.metros })) }]}
            decimales={0}
            unidad=" m"
            ancho={400}
            alto={180}
            pad={{ t: 20, b: 30, l: 50, r: 15 }}
            minimoPuntos={2}
            textoVacio="Hace falta más de un test para ver la evolución"
          />
          <div className={styles.notaChica}>{tests.length} tests de Yo-Yo</div>
        </div>
        <div>
          <div className={styles.tituloChico}>Historial de Yo-Yo</div>
          <div className={styles.historial}>
            {tests.length === 0 ? (
              <div className={styles.sinMediciones}>Sin tests de Yo-Yo</div>
            ) : (
              <table className={cx(styles.tabla, styles.tablaChica)}>
                <thead>
                  <tr>
                    <th className={styles.izq}>Fecha</th>
                    <th className={styles.der}>Resultado</th>
                    <th className={styles.der}>Distancia</th>
                    <th className={styles.izq}>Comentario</th>
                  </tr>
                </thead>
                <tbody>
                  {[...tests].reverse().map((t, i) => (
                    <tr key={i}>
                      <td>{t.fecha || "—"}</td>
                      <td className={styles.der}>{t.resultado}</td>
                      <td className={cx(styles.der, styles.negrita)}>{metros(t.metros)} m</td>
                      <td>{t.comentario || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
