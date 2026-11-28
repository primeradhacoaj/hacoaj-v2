"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { COOKIE_DIVISION } from "@/lib/data/divisiones";

// Guarda la división que eligió la persona en el selector de la barra del panel y vuelve a dibujar la pantalla con
// sus datos. Si elige una división que no puede mirar, `obtenerDivisiones` la ignora (y la base tampoco le
// devolvería esos datos).
export async function elegirDivision(slug) {
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,40}$/.test(slug)) return;
  (await cookies()).set(COOKIE_DIVISION, slug, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  refresh();
}
