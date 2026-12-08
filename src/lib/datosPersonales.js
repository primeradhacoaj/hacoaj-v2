// Datos personales obligatorios del jugador (formulario "Completá tus datos", decidido por el usuario el 2026-12-08).
// A cualquier jugador al que le falte alguno, la app le muestra el formulario antes de dejarlo seguir
// (`src/app/(jugador)/_componentes/CompletarDatos.js`). La base valida lo mismo en `completar_mis_datos`.

export const POSICIONES = ["Arquero", "Central", "Lateral", "Volante", "Delantero"];
// Sin "Ambidiestro" (decidido por el usuario).
export const PIERNAS = ["Derecha", "Izquierda"];

export const FECHA_MINIMA = "1950-01-01";
const EDAD_MINIMA = 8;

// Fecha "aaaa-mm-dd" de hace `EDAD_MINIMA` años: la fecha de nacimiento más nueva aceptada.
export function fechaMaxima(hoy = new Date()) {
  const limite = new Date(hoy.getFullYear() - EDAD_MINIMA, hoy.getMonth(), hoy.getDate());
  const dos = (n) => String(n).padStart(2, "0");
  return `${limite.getFullYear()}-${dos(limite.getMonth() + 1)}-${dos(limite.getDate())}`;
}

// Qué datos obligatorios le faltan a un perfil ({ fechaNacimiento, posicion, piernaHabil }, vacíos = "" o null).
// El año 1900 es "desconocido" (se usa para quien solo tiene día y mes): cuenta como faltante.
export function datosFaltantes({ fechaNacimiento, posicion, piernaHabil }) {
  const faltan = [];
  if (!fechaNacimiento || fechaNacimiento < "1901-01-01") faltan.push("fechaNacimiento");
  if (!posicion) faltan.push("posicion");
  if (!piernaHabil) faltan.push("piernaHabil");
  return faltan;
}

// Valida lo que el jugador completó, solo para los campos que le faltaban.
// Devuelve { ok: true } o { ok: false, errores: { campo: mensaje } }.
export function validarDatosPersonales(valores, faltan, hoy = new Date()) {
  const errores = {};
  if (faltan.includes("fechaNacimiento")) {
    const f = valores.fechaNacimiento;
    if (!f) errores.fechaNacimiento = "Completá tu fecha de nacimiento";
    else if (f < FECHA_MINIMA || f > fechaMaxima(hoy)) errores.fechaNacimiento = "La fecha no es válida";
  }
  if (faltan.includes("posicion") && !POSICIONES.includes(valores.posicion)) errores.posicion = "Elegí una posición";
  if (faltan.includes("piernaHabil") && !PIERNAS.includes(valores.piernaHabil)) errores.piernaHabil = "Elegí tu pierna hábil";
  return Object.keys(errores).length ? { ok: false, errores } : { ok: true };
}
