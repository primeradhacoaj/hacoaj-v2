// Divisiones (planteles) del lado del servidor: cuáles puede mirar quien está conectado, cuál eligió y los
// períodos de pertenencia de cada persona.
//
// La división elegida se guarda en la cookie `division` (la cambia `elegirDivision`, una función de servidor).
// Si la cookie no existe o apunta a una división que la persona no puede mirar, se usa la primera que sí puede
// (Primera D para quien la tiene).

import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export const COOKIE_DIVISION = "division";
export const SLUG_PRIMERA = "primera-d";
// La cuenta de prueba del club vive en esta división (solo la ve el administrador).
export const SLUG_PRUEBA = "prueba";

const ROLES_QUE_VEN_TODO = ["tecnico_superior", "administrador"];

// { divisiones: [{ id, slug, nombre }], actual: { id, slug, nombre, esPrimera, esPrueba } | null, veTodas, rol }
// `cache`: varias partes de una misma página (barra, contenido) la piden y se consulta una sola vez.
export const obtenerDivisiones = cache(async () => {
  const supabase = await createClient();
  const vacio = { divisiones: [], actual: null, veTodas: false, rol: null };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return vacio;

  const { data: perfil } = await supabase.from("perfiles").select("id, rol").eq("auth_user_id", user.id).maybeSingle();
  if (!perfil) return vacio;

  const veTodas = ROLES_QUE_VEN_TODO.includes(perfil.rol);
  const { data: todas } = await supabase.from("divisiones").select("id, slug, nombre").order("orden");

  let visibles = (todas ?? []).filter((d) => perfil.rol === "administrador" || d.slug !== SLUG_PRUEBA);
  if (!veTodas) {
    const { data: propias } = await supabase
      .from("division_integrantes")
      .select("division_id")
      .eq("perfil_id", perfil.id)
      .is("hasta", null);
    const ids = new Set((propias ?? []).map((p) => p.division_id));
    visibles = visibles.filter((d) => ids.has(d.id));
  }

  const elegida = (await cookies()).get(COOKIE_DIVISION)?.value;
  const actual = visibles.find((d) => d.slug === elegida) ?? visibles[0] ?? null;

  return {
    divisiones: visibles,
    actual: actual && { ...actual, esPrimera: actual.slug === SLUG_PRIMERA, esPrueba: actual.slug === SLUG_PRUEBA },
    veTodas,
    rol: perfil.rol,
  };
});

export { filtroParaDivision, obtenerPeriodos } from "./periodosDivision";
