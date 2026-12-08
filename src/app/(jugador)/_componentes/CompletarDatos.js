"use client";

import { useState } from "react";
import PantallaDatos from "@/components/PantallaDatos";
import { useSesion } from "@/components/SesionProvider";
import TarjetaJugador from "@/components/TarjetaJugador";
import TituloBloque from "@/components/TituloBloque";
import { completarMisDatos } from "@/lib/data/datosPersonales";
import { FECHA_MINIMA, PIERNAS, POSICIONES, fechaMaxima, validarDatosPersonales } from "@/lib/datosPersonales";
import { createClient } from "@/lib/supabase/client";
import { BotonEnviar, Campo, OpcionesRadio, Pregunta, TarjetaFormulario } from "../encuestas/_componentes/Formulario";
import styles from "./CompletarDatos.module.css";

// "Completá tus datos": si al jugador le falta la fecha de nacimiento, la posición o la pierna hábil
// (`sesion.faltanDatos`), se muestra esto en lugar de cualquier pantalla del jugador hasta que lo complete.
// Los tres datos aparecen siempre; los que ya estaban cargados (por el administrador o el DT) se muestran y no se
// pueden cambiar acá. Se guarda con `completar_mis_datos`, que solo completa lo que falta.
//
// Se usa en `src/app/(jugador)/layout.js`, dentro de <Guardia>.
export default function CompletarDatos({ children }) {
  const { sesion, recargar } = useSesion();
  if ((sesion.faltanDatos ?? []).length === 0) return children;
  return <FormularioDatos sesion={sesion} alGuardar={(valores) => completarMisDatos(createClient(), valores)} alTerminar={recargar} />;
}

// El formulario en sí (separado para poder probarlo y verlo sin una sesión real).
//   sesion      { nombre, foto, faltanDatos, fechaNacimiento, posicion, piernaHabil }
//   alGuardar   (valores) => Promise<{ ok, error? }>
//   alTerminar  () => Promise: se llama después de guardar bien
export function FormularioDatos({ sesion, alGuardar, alTerminar }) {
  const faltan = sesion.faltanDatos ?? [];
  const [valores, setValores] = useState({ fechaNacimiento: "", posicion: "", piernaHabil: "" });
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [guardando, setGuardando] = useState(false);

  const falta = (campo) => faltan.includes(campo);
  const cambiar = (campo, valor) => {
    setValores((actuales) => ({ ...actuales, [campo]: valor }));
    setErrores((actuales) => ({ ...actuales, [campo]: "" }));
    setErrorGeneral("");
  };

  async function guardar() {
    const validacion = validarDatosPersonales(valores, faltan);
    if (!validacion.ok) return setErrores(validacion.errores);
    setGuardando(true);
    const resultado = await alGuardar(valores);
    if (!resultado.ok) {
      setGuardando(false);
      return setErrorGeneral(resultado.error);
    }
    await alTerminar(); // con los datos completos, deja de mostrarse este formulario
    setGuardando(false);
  }

  const yaCargado = (texto) => <div className={styles.yaCargado}>{texto} · ya cargado</div>;
  const fechaLegible = (iso) => iso.split("-").reverse().join("/");

  return (
    <PantallaDatos ancho="angosto">
      <TarjetaJugador nombre={sesion.nombre} foto={sesion.foto} subtitulo="Completá tus datos" />

      <TituloBloque color="#c9a83e">Antes de seguir</TituloBloque>
      <p className={styles.intro}>
        Necesitamos estos datos para tu ficha y para comparar tus tests. Es una sola vez: después los puede corregir el
        administrador.
      </p>

      <TarjetaFormulario holgada>
        <Pregunta etiqueta="🎂 Fecha de nacimiento" obligatoria error={errores.fechaNacimiento}>
          {falta("fechaNacimiento") ? (
            <Campo
              type="date"
              value={valores.fechaNacimiento}
              min={FECHA_MINIMA}
              max={fechaMaxima()}
              onChange={(e) => cambiar("fechaNacimiento", e.target.value)}
              aria-label="Fecha de nacimiento"
            />
          ) : (
            yaCargado(fechaLegible(sesion.fechaNacimiento))
          )}
        </Pregunta>

        <Pregunta etiqueta="⚽ Posición" obligatoria error={errores.posicion}>
          {falta("posicion") ? (
            <OpcionesRadio
              nombre="posicion"
              opciones={POSICIONES}
              valor={valores.posicion}
              alCambiar={(v) => cambiar("posicion", v)}
            />
          ) : (
            yaCargado(sesion.posicion)
          )}
        </Pregunta>

        <Pregunta etiqueta="🦶 Pierna hábil" obligatoria error={errores.piernaHabil}>
          {falta("piernaHabil") ? (
            <OpcionesRadio
              nombre="pierna"
              opciones={PIERNAS}
              valor={valores.piernaHabil}
              alCambiar={(v) => cambiar("piernaHabil", v)}
            />
          ) : (
            yaCargado(sesion.piernaHabil)
          )}
        </Pregunta>

        {errorGeneral && (
          <div className={styles.error} role="alert">
            {errorGeneral}
          </div>
        )}

        <BotonEnviar onClick={guardar} disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar y continuar"}
        </BotonEnviar>
      </TarjetaFormulario>
    </PantallaDatos>
  );
}
