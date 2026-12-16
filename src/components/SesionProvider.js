"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { datosFaltantes } from "@/lib/datosPersonales";
import { olvidarDispositivoPush } from "@/lib/push";
import { createClient } from "@/lib/supabase/client";

// SESIÓN REAL con Supabase Auth.
// La sesión de login (JWT) la maneja Supabase; acá se le suma el perfil del
// club (nombre, rol, posición…) que sale de la tabla `perfiles`. El resto de la
// app sigue usando `useSesion()` igual que con la sesión simulada de antes.
//
// Se usa useSyncExternalStore (como antes) para que el servidor y el navegador
// coincidan: en el servidor la sesión es "cargando", y recién en el navegador
// se sabe si hay alguien logueado.

const CARGANDO = { sesion: null, cargando: true };
let estado = CARGANDO;
const oyentes = new Set();
let escuchando = false;

function publicar(nuevo) {
  // Supabase avisa también cuando se vuelve a la pestaña; si no cambió nada,
  // no hace falta volver a dibujar.
  if (JSON.stringify(nuevo) === JSON.stringify(estado)) return;
  estado = nuevo;
  oyentes.forEach((aviso) => aviso());
}

async function cargarPerfil(session) {
  const supabase = createClient();
  const { data: perfil, error } = await supabase
    .from("perfiles")
    .select("id, nombre, rol, posicion, pierna_habil, fecha_nacimiento, foto_path, acceso_bloqueado")
    .eq("auth_user_id", session.user.id)
    .maybeSingle();

  if (error) {
    publicar({ sesion: null, cargando: false });
    return;
  }
  // Una cuenta de login sin perfil en el club no tiene acceso a nada.
  // Tampoco quien tiene el acceso bloqueado (si tenía la app abierta cuando se lo bloquearon).
  if (!perfil || perfil.acceso_bloqueado) {
    await supabase.auth.signOut();
    return;
  }

  // Divisiones en las que está hoy (el menú del jugador muestra el Torneo solo a los de Primera D).
  const { data: pertenencias } = await supabase
    .from("division_integrantes")
    .select("divisiones(slug, nombre, orden)")
    .eq("perfil_id", perfil.id)
    .is("hasta", null);
  const divisiones = (pertenencias ?? [])
    .map((f) => f.divisiones)
    .filter(Boolean)
    .sort((a, b) => a.orden - b.orden)
    .map(({ slug, nombre }) => ({ slug, nombre }));

  publicar({
    cargando: false,
    sesion: {
      id: perfil.id,
      usuario: (session.user.email ?? "").split("@")[0],
      nombre: perfil.nombre,
      rol: perfil.rol,
      posicion: perfil.posicion ?? "",
      piernaHabil: perfil.pierna_habil ?? "",
      fechaNacimiento: perfil.fecha_nacimiento ?? "",
      // Datos obligatorios que le faltan (solo a jugadores): si hay alguno, la app le pide completarlos primero.
      faltanDatos:
        perfil.rol === "jugador"
          ? datosFaltantes({
              fechaNacimiento: perfil.fecha_nacimiento,
              posicion: perfil.posicion,
              piernaHabil: perfil.pierna_habil,
            })
          : [],
      divisiones,
      // URL pública de la foto (bucket `avatares`), o null si la persona no tiene
      foto: perfil.foto_path
        ? supabase.storage.from("avatares").getPublicUrl(perfil.foto_path).data.publicUrl
        : null,
    },
  });
}

function escuchar() {
  if (escuchando) return;
  escuchando = true;
  createClient().auth.onAuthStateChange((evento, session) => {
    if (!session || evento === "SIGNED_OUT") {
      publicar({ sesion: null, cargando: false });
      return;
    }
    if (["INITIAL_SESSION", "SIGNED_IN", "USER_UPDATED"].includes(evento)) {
      // No se hacen consultas a Supabase adentro del callback (puede
      // trabarse): se difiere al próximo ciclo.
      setTimeout(() => cargarPerfil(session), 0);
    }
  });
}

function suscribir(aviso) {
  oyentes.add(aviso);
  escuchar();
  return () => oyentes.delete(aviso);
}

const SesionContext = createContext(null);

export function SesionProvider({ children }) {
  const { sesion, cargando } = useSyncExternalStore(
    suscribir,
    () => estado,
    () => CARGANDO,
  );

  const cerrar = useCallback(async () => {
    const supabase = createClient();
    // Antes de cerrar (después ya no hay sesión para hacerlo): este dispositivo deja de recibir avisos de la cuenta.
    await olvidarDispositivoPush(supabase);
    await supabase.auth.signOut();
  }, []);

  // Vuelve a leer el perfil (por ejemplo, después de que el jugador completó sus datos).
  const recargar = useCallback(async () => {
    const { data } = await createClient().auth.getSession();
    if (data.session) await cargarPerfil(data.session);
  }, []);

  const valor = useMemo(() => ({ sesion, cargando, cerrar, recargar }), [sesion, cargando, cerrar, recargar]);

  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>;
}

// Devuelve { sesion, cargando, cerrar(), recargar() }.
//   sesion    { id (del perfil), usuario, nombre, rol, posicion, piernaHabil, fechaNacimiento, faltanDatos, divisiones: [{ slug, nombre }],
//             foto } o null si nadie inició sesión. `faltanDatos`: campos obligatorios vacíos (solo jugadores).
//   cargando  true un instante, hasta saber si hay sesión guardada
// Iniciar sesión se hace con `iniciarSesion` (src/lib/data/usuarios.js): el
// provider se entera solo cuando Supabase confirma el login.
export function useSesion() {
  const contexto = useContext(SesionContext);
  if (!contexto) {
    throw new Error("useSesion se usa dentro de <SesionProvider>");
  }
  return contexto;
}
