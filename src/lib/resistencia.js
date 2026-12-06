// Lógica del test de resistencia: Yo-Yo de recuperación intermitente, nivel 1 (Yo-Yo IR1).
//
// Cómo se anota el resultado: "18.5" = nivel 18, pasada 5. NO es un número con decimales: después de 16.8 viene 17.1.
// Cada pasada es ida y vuelta de 20 m (40 m). Los niveles 5, 9, 11, 12 y 13 tienen 1, 1, 2, 3 y 4 pasadas; del 14 en
// adelante, 8 cada uno. Con eso se calcula la distancia total recorrida.
//
// Referencias por posición: las del Excel del cuerpo técnico ("Referencias 4 y 5 fútbol juvenil argentino"). Arqueros:
// en el Excel el 17.4 figuraba en Aceptable y en Muy bueno; se decidió que 17.4 es Aceptable y Muy bueno empieza en 17.5,
// igual que en las demás posiciones (Muy bueno arranca una pasada después del tope de Aceptable).

export const NOMBRE_TEST = "Yo-Yo de recuperación intermitente nivel 1";

// Pasadas de 40 m de cada nivel (del 14 al 23: 8 cada uno).
const PASADAS_POR_NIVEL = { 5: 1, 9: 1, 11: 2, 12: 3, 13: 4 };
const NIVELES = [5, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const pasadasDe = (nivel) => PASADAS_POR_NIVEL[nivel] ?? 8;

// "18.5" -> { nivel: 18, pasada: 5 }. null si no tiene esa forma.
export function leerResultado(resultado) {
  const m = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(String(resultado ?? "").trim());
  if (!m) return null;
  return { nivel: Number(m[1]), pasada: m[2] === undefined ? 0 : Number(m[2]) };
}

// Distancia total en metros hasta ese nivel y pasada. Si la pasada anotada no existe en ese nivel (por ejemplo "16.9"),
// se cuenta igual, como pasadas de más: así "16.9" da lo mismo que "17.1".
export function distancia(resultado) {
  const r = typeof resultado === "string" ? leerResultado(resultado) : resultado;
  if (!r || !NIVELES.includes(r.nivel)) return null;
  const pasadasAntes = NIVELES.filter((n) => n < r.nivel).reduce((suma, n) => suma + pasadasDe(n), 0);
  return (pasadasAntes + r.pasada) * 40;
}

// La pasada anterior a un resultado ("19.6" -> "19.5"; "17.1" -> "16.8"), para mostrar "18.5 a 19.5".
export function pasadaAnterior(resultado) {
  const r = leerResultado(resultado);
  if (!r) return "";
  if (r.pasada > 1) return `${r.nivel}.${r.pasada - 1}`;
  const nivelAnterior = [...NIVELES].reverse().find((n) => n < r.nivel);
  return nivelAnterior ? `${nivelAnterior}.${pasadasDe(nivelAnterior)}` : "";
}

// Grupos de la referencia y cómo se llaman en la app las posiciones.
export const REFERENCIAS = {
  volantes: { nombre: "Volantes centrales / internos", aceptable: "18.5", muyBueno: "19.6" },
  laterales: { nombre: "Laterales / carrileros", aceptable: "18.3", muyBueno: "19.4" },
  extremos: { nombre: "Extremos / volantes exteriores", aceptable: "18.1", muyBueno: "19.2" },
  delanteros: { nombre: "Centrodelanteros", aceptable: "17.7", muyBueno: "18.7" },
  centrales: { nombre: "Marcadores centrales", aceptable: "17.5", muyBueno: "18.6" },
  arqueros: { nombre: "Arqueros", aceptable: "16.3", muyBueno: "17.5" },
};

const GRUPO_DE_POSICION = {
  Arquero: "arqueros",
  Central: "centrales",
  Lateral: "laterales",
  Volante: "volantes",
  Delantero: "delanteros",
};

export function referenciaDe(posicion) {
  const grupo = GRUPO_DE_POSICION[posicion];
  return grupo ? { grupo, ...REFERENCIAS[grupo] } : null;
}

// Semáforo del resultado según la posición: { tono, texto, referencia } o null si no hay posición o resultado válido.
//   tono: "red" | "yellow" | "green" (los de InsigniaEstado)
export function clasificar(resultado, posicion) {
  const referencia = referenciaDe(posicion);
  const metros = distancia(resultado);
  if (!referencia || metros === null) return null;
  if (metros >= distancia(referencia.muyBueno)) return { tono: "green", texto: "Muy bueno", referencia };
  if (metros >= distancia(referencia.aceptable)) return { tono: "yellow", texto: "Aceptable", referencia };
  return { tono: "red", texto: "Insuficiente", referencia };
}

// Bandas de color en metros para el gráfico del historial (según la posición).
export function zonasEnMetros(posicion) {
  const referencia = referenciaDe(posicion);
  if (!referencia) return null;
  const aceptable = distancia(referencia.aceptable);
  const muyBueno = distancia(referencia.muyBueno);
  return [
    { min: muyBueno, max: 99999, color: "#10b981" },
    { min: aceptable, max: muyBueno, color: "#f59e0b" },
    { min: 0, max: aceptable, color: "#ef4444" },
  ];
}

export const COLOR_TONO = { green: "#10b981", yellow: "#f59e0b", red: "#ef4444" };

// Textos para el jugador: qué mide el test y cómo leer el resultado.
export const GLOSARIO_RESISTENCIA = [
  {
    sigla: "Yo-Yo IR1",
    texto:
      "Test de recuperación intermitente nivel 1. Corrés ida y vuelta 20 metros al ritmo de un pitido que se va acelerando, con 10 segundos de pausa activa entre cada pasada. Mide tu capacidad de repetir esfuerzos intensos con poca recuperación, como en un partido.",
  },
  {
    sigla: "Resultado",
    texto:
      "Se anota nivel y pasada: 18.5 es nivel 18, pasada 5. No es un número con decimales: después de 16.8 viene 17.1.",
  },
  {
    sigla: "Distancia",
    texto: "Los metros que llegaste a correr. Cada pasada es ida y vuelta de 20 m.",
    formula: "Distancia = pasadas completadas × 40 m",
  },
  {
    sigla: "Referencia",
    texto:
      "Valores del fútbol juvenil argentino para cada posición: Insuficiente, Aceptable o Muy bueno. Si no tenés posición cargada, no se puede comparar.",
  },
];
