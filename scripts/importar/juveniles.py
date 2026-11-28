"""
Importa el Excel de evaluaciones de los juveniles (4ta, 5ta y 6ta AFA) a Supabase.

Igual que `importar.py`, genera UN archivo SQL (en salida/, fuera de git) y lo ejecuta con el CLI de Supabase en una
sola transacción:

  --modo simulacro   (por defecto) corre todo y hace ROLLBACK: valida cada restricción sin guardar nada.
  --modo real        hace COMMIT (exige --confirmo). Solo AGREGA datos: no borra ni pisa nada. Si ya hay alguien en
                     4ta, 5ta o 6ta, se frena (la importación ya corrió).

Reglas (acordadas con el usuario, 2026-11-28):
  · Un test cuenta solo si tiene VMP (fuerza) o Estadio (Yo-Yo): la carga venía precargada para todos.
  · Se crea a una persona nueva si tiene al menos un test, o peso o talla. Las demás, no (por ahora).
  · Quien ya está en la base no se duplica: se le suma la división juvenil (salvo las excepciones del archivo de
    decisiones) y se le cargan sus datos.
  · Cada persona queda en TODAS las divisiones en las que figura en el Excel, desde el 2026-01-01.
  · Fecha de todos los tests (fuerza y Yo-Yo) y del pesaje: la del Excel, 2026-10-19.
  · Sentadilla: carga, VMP, peso, RM (tabla de la app) y fuerza relativa. Pecho: carga, VMP y peso, SIN RM ni
    fuerza relativa (con 40 kg la tabla no sirve; pendiente con el técnico).
  · Yo-Yo: el resultado tal cual ("18.5" = nivel 18, pasada 5), aunque la pasada no exista (pendiente con el técnico).
  · Peso y talla: si una persona tiene valores distintos entre hojas, no se carga ninguno (pendiente con el técnico).
    La talla pasa a ser la altura de su ficha (perfiles.altura).
  · El DNI se usa solo para reconocer a la misma persona entre hojas: no se guarda.

Personas puntuales (no van en el código, son datos personales): scripts/importar/juveniles_decisiones.json
  { "no_sumar_a_division": ["Apellido, Nombre", …] }

Uso (desde la raíz del repo):
  python scripts/importar/juveniles.py "C:\\ruta\\Evaluaciones BVT juveniles.xlsx"
  python scripts/importar/juveniles.py "…xlsx" --modo real --confirmo
"""

import argparse
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
import uuid
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent.parent
NS = uuid.UUID("2b9c5d0e-3f61-4a7b-8c1d-9e0f1a2b3c4d")  # fijo: ids repetibles entre corridas
DESDE = "2026-01-01"
DIVISION = {"4": "4ta-afa", "5": "5ta-afa", "6": "6ta-afa"}

# Misma tabla que src/lib/estimacionRm.js: [porcentaje, vmp sentadilla, vmp pecho]
TABLA_RM = [
    (0.4, 1.28, 1.13), (0.45, 1.21, 1.07), (0.5, 1.14, 0.95), (0.55, 1.07, 0.87), (0.6, 1.0, 0.78),
    (0.65, 0.92, 0.7), (0.7, 0.84, 0.62), (0.75, 0.76, 0.55), (0.8, 0.68, 0.47), (0.85, 0.59, 0.39),
    (0.9, 0.51, 0.32), (0.95, 0.42, 0.25), (1.0, 0.32, 0.18),
]


def estimar_rm(tipo, vmp, carga):
    """Igual que estimarRm de la app (interpola; fuera de la tabla usa el extremo)."""
    if not vmp or not carga or vmp <= 0 or carga <= 0:
        return None
    c = 1 if tipo == "sentadilla" else 2
    filas = sorted(TABLA_RM, key=lambda f: -f[c])
    if vmp >= filas[0][c]:
        return carga / filas[0][0]
    if vmp <= filas[-1][c]:
        return carga / filas[-1][0]
    for alta, baja in zip(filas, filas[1:]):
        if baja[c] <= vmp <= alta[c]:
            t = (alta[c] - vmp) / (alta[c] - baja[c])
            return carga / (alta[0] + t * (baja[0] - alta[0]))
    return None


# ── Lectura del Excel (sin dependencias) ────────────────────────────────────
NSX = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
       "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}


def leer_excel(ruta):
    z = zipfile.ZipFile(ruta)
    ss = ["".join(t.text or "" for t in si.iter("{%s}t" % NSX["m"]))
          for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NSX)]
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}

    def col(ref):
        n = 0
        for ch in re.match(r"[A-Z]+", ref).group():
            n = n * 26 + ord(ch) - 64
        return n - 1

    hojas = {}
    for s in ET.fromstring(z.read("xl/workbook.xml")).find("m:sheets", NSX):
        destino = rels[s.get("{%s}id" % NSX["r"])].lstrip("/")
        destino = destino if destino.startswith("xl/") else "xl/" + destino
        filas = []
        for row in ET.fromstring(z.read(destino)).iter("{%s}row" % NSX["m"]):
            d = {}
            for c in row.findall("m:c", NSX):
                v = c.find("m:v", NSX)
                if c.get("t") == "inlineStr":
                    d[col(c.get("r"))] = "".join(x.text or "" for x in c.iter("{%s}t" % NSX["m"]))
                elif v is not None:
                    d[col(c.get("r"))] = ss[int(v.text)] if c.get("t") == "s" else v.text
            filas.append(d)
        hojas[s.get("name")] = filas
    return hojas


def numero(texto):
    if texto is None or str(texto).strip() == "":
        return None
    t = str(texto).strip().replace(" ", "")
    if not re.fullmatch(r"-?\d+([.,]\d+)?", t):
        raise ValueError(f"no es un número: {texto!r}")
    return float(t.replace(",", "."))


def tokens(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.findall(r"[a-z]+", s)


def nombre_natural(apellido_nombre):
    """'Apellido, Nombres' -> 'Nombres Apellido' (como están los nombres en la base)."""
    limpio = re.sub(r"\s+", " ", apellido_nombre).strip()
    if "," not in limpio:
        return limpio
    apellido, nombres = [p.strip() for p in limpio.split(",", 1)]
    return f"{nombres} {apellido}".strip()


def registros_del_excel(hojas):
    regs = []
    fecha_excel = None
    for hoja, filas in hojas.items():
        m = re.search(r"(\d)ta", hoja, re.I)
        if not m:
            continue
        cat = m.group(1)
        tipo = "yoyo" if "YOYO" in hoja.upper() else "sentadilla" if "Sentadilla" in hoja else "pecho"
        i_enc = next(i for i, d in enumerate(filas) if any(str(v).strip() == "#" for v in d.values()))
        enc = {str(v).strip(): k for k, v in filas[i_enc].items()}
        for d in filas[:i_enc]:
            vals = [v for _, v in sorted(d.items())]
            if len(vals) > 1 and vals[0] == "Fecha:" and re.fullmatch(r"\d+(\.0)?", str(vals[1])):
                f = (dt.date(1899, 12, 30) + dt.timedelta(days=int(float(vals[1])))).isoformat()
                if fecha_excel and f != fecha_excel:
                    raise SystemExit(f"Hay dos fechas distintas en el Excel: {fecha_excel} y {f}")
                fecha_excel = f
        kn = enc["Apellido y nombre"]
        for d in filas[i_enc + 1:]:
            if not str(d.get(kn, "")).strip():
                continue
            g = lambda nombre: numero(d.get(enc[nombre])) if nombre in enc else None  # noqa: E731
            r = dict(hoja=hoja, cat=cat, tipo=tipo, nombre_excel=re.sub(r"\s+", " ", d[kn]).strip(),
                     dni=g("DNI"), carga=g("Carga Externa") if "Carga Externa" in enc else g("Carga"),
                     vmp=g("VMP"), peso=g("Peso Corporal"), talla=g("Talla"),
                     estadio=str(d.get(enc["Estadio"])).strip() if "Estadio" in enc and str(d.get(enc["Estadio"], "")).strip() else None)
            r["clave"] = " ".join(sorted(tokens(r["nombre_excel"])))
            regs.append(r)
    if not fecha_excel:
        raise SystemExit("No encontré la fecha de los tests en el Excel")
    return regs, fecha_excel


# ── Base de datos ───────────────────────────────────────────────────────────
def npx():
    return shutil.which("npx.cmd") or shutil.which("npx") or r"C:\Program Files\nodejs\npx.cmd"


def consulta(sql, solo_lectura):
    env = dict(os.environ)
    env["PATH"] = r"C:\Program Files\nodejs;" + env.get("PATH", "")
    args = [npx(), "--yes", "supabase@latest", "db", "query", "--linked", "--output", "json"]
    args += ["--read-only"] if solo_lectura else ["--yes"]
    if os.path.exists(sql):
        args += ["-f", sql]
    else:
        args += [sql]
    r = subprocess.run(args, cwd=RAIZ, capture_output=True, text=True, encoding="utf-8", env=env)
    salida = (r.stdout or "") + (r.stderr or "")
    m = re.search(r'\{\s*"boundary".*\}', salida, re.S)
    if r.returncode != 0 or m is None:
        raise SystemExit("Falló la consulta a la base:\n" + salida[-3000:])
    return json.loads(m.group(0))["rows"]


def leer_base():
    return consulta(
        "select p.id, p.nombre, p.rol::text as rol, p.usuario, "
        "(select array_agg(d.slug) from public.division_integrantes di join public.divisiones d on d.id = di.division_id "
        " where di.perfil_id = p.id and di.hasta is null) as abiertas "
        "from public.perfiles p",
        solo_lectura=True,
    )


# ── Armar la importación ────────────────────────────────────────────────────
def armar(regs, base, decisiones):
    no_sumar = {" ".join(sorted(tokens(n))) for n in decisiones.get("no_sumar_a_division", [])}
    jugadores_base = [b for b in base if b["rol"] == "jugador" and b["usuario"] != "hacoaj"]
    for b in jugadores_base:
        b["tok"] = set(tokens(b["nombre"]))

    # Una persona = mismo DNI (si lo tiene) o mismo nombre.
    personas = {}
    por_dni = {}
    for r in regs:
        clave = por_dni.get(r["dni"]) if r["dni"] else None
        clave = clave or r["clave"]
        if r["dni"]:
            por_dni.setdefault(r["dni"], clave)
        personas.setdefault(clave, []).append(r)

    informe = dict(advertencias=[], nuevos=[], existentes=[], sin_crear=0)
    filas = dict(perfiles=[], divisiones=[], altura=[], pesos=[], fuerza=[], yoyo=[])

    for clave, rs in personas.items():
        nombre_excel = rs[0]["nombre_excel"]
        t = set(clave.split())
        coincide = [b for b in jugadores_base if b["tok"] == t] or \
                   [b for b in jugadores_base if len(b["tok"] & t) >= 2 and (b["tok"] <= t or t <= b["tok"])]
        if len(coincide) > 1:
            raise SystemExit(f"{nombre_excel}: coincide con varias personas de la base: {[b['nombre'] for b in coincide]}")

        fuerza = {tp: [r for r in rs if r["tipo"] == tp and r["vmp"] is not None] for tp in ("sentadilla", "pecho")}
        yoyo = [r for r in rs if r["tipo"] == "yoyo" and r["estadio"]]
        pesos = {r["peso"] for r in rs if r["peso"] is not None}
        tallas = {r["talla"] for r in rs if r["talla"] is not None}
        medidas_dudosas = len(pesos) > 1 or len(tallas) > 1
        if medidas_dudosas:
            informe["advertencias"].append(f"{nombre_excel}: peso o talla distintos entre hojas ({sorted(pesos)} / {sorted(tallas)}): no se cargan")
        peso = None if medidas_dudosas or not pesos else pesos.pop()
        talla = None if medidas_dudosas or not tallas else tallas.pop()
        tiene_algo = any(fuerza.values()) or yoyo or peso or talla or (medidas_dudosas and (pesos or tallas))

        if coincide:
            perfil_id = coincide[0]["id"]
            informe["existentes"].append(f"{nombre_excel} -> {coincide[0]['nombre']}")
        elif tiene_algo:
            perfil_id = str(uuid.uuid5(NS, f"juvenil:{int(rs[0]['dni']) if rs[0]['dni'] else clave}"))
            filas["perfiles"].append([perfil_id, nombre_natural(nombre_excel)])
            informe["nuevos"].append(nombre_natural(nombre_excel))
        else:
            informe["sin_crear"] += 1
            continue

        # Divisiones: todas las del Excel (salvo excepciones), menos las que ya tiene abiertas.
        if clave not in no_sumar:
            abiertas = set((coincide[0]["abiertas"] or []) if coincide else [])
            for cat in sorted({r["cat"] for r in rs}):
                if DIVISION[cat] not in abiertas:
                    filas["divisiones"].append([perfil_id, DIVISION[cat]])

        if talla:
            filas["altura"].append([perfil_id, talla])
        if peso:
            filas["pesos"].append([perfil_id, peso])
        for tipo, lista in fuerza.items():
            distintos = {(r["carga"], r["vmp"]) for r in lista}
            if len(distintos) > 1:
                raise SystemExit(f"{nombre_excel}: dos resultados distintos de {tipo}: {distintos}")
            if not lista:
                continue
            r = lista[0]
            rm = estimar_rm(tipo, r["vmp"], r["carga"]) if tipo == "sentadilla" else None
            frel = round(rm / peso, 2) if rm and peso else None
            filas["fuerza"].append([perfil_id, tipo, r["carga"], r["vmp"], peso, round(rm, 2) if rm else None, frel])
        resultados = {r["estadio"] for r in yoyo}
        if len(resultados) > 1:
            raise SystemExit(f"{nombre_excel}: dos resultados distintos de Yo-Yo: {resultados}")
        if resultados:
            res = resultados.pop()
            m = re.fullmatch(r"(\d+)(?:\.(\d+))?", res)
            if not m:
                raise SystemExit(f"{nombre_excel}: Yo-Yo con formato raro: {res!r}")
            filas["yoyo"].append([perfil_id, res, int(m.group(1)), int(m.group(2)) if m.group(2) is not None else None])
    return filas, informe


def json_sql(filas):
    return "$j$" + json.dumps(filas, ensure_ascii=False, separators=(",", ":")) + "$j$::jsonb"


def construir_sql(filas, fecha, modo):
    p = ["begin;\n",
         # Frena si ya corrió: las juveniles arrancan vacías.
         "do $$ begin if exists (select 1 from public.division_integrantes di join public.divisiones d on d.id = di.division_id "
         "where d.slug in ('4ta-afa','5ta-afa','6ta-afa')) then raise exception 'Ya hay gente en 4ta, 5ta o 6ta: esta importación ya corrió'; "
         "end if; end $$;\n",
         # Personas nuevas: jugadores sin login (quedan activas al entrar a su división).
         f"insert into public.perfiles (id, nombre, rol, estado) select (v->>0)::uuid, v->>1, 'jugador', 'inactivo' "
         f"from jsonb_array_elements({json_sql(filas['perfiles'])}) v;\n",
         f"insert into public.division_integrantes (perfil_id, division_id, desde) select (v->>0)::uuid, d.id, '{DESDE}' "
         f"from jsonb_array_elements({json_sql(filas['divisiones'])}) v join public.divisiones d on d.slug = v->>1;\n",
         f"update public.perfiles p set altura = (v->>1)::numeric from jsonb_array_elements({json_sql(filas['altura'])}) v "
         f"where p.id = (v->>0)::uuid;\n",
         f"insert into public.pesos (perfil_id, fecha, peso) select (v->>0)::uuid, '{fecha}', (v->>1)::numeric "
         f"from jsonb_array_elements({json_sql(filas['pesos'])}) v;\n",
         "insert into public.fuerza_tests (perfil_id, tipo, fecha_test, carga_externa, vmp, peso, rm_estimado, f_relativa, fecha_peso) "
         f"select (v->>0)::uuid, (v->>1)::public.tipo_fuerza, '{fecha}', (v->>2)::numeric, (v->>3)::numeric, (v->>4)::numeric, "
         f"(v->>5)::numeric, (v->>6)::numeric, case when v->>4 is not null then '{fecha}'::date end "
         f"from jsonb_array_elements({json_sql(filas['fuerza'])}) v;\n",
         f"insert into public.resistencia_tests (perfil_id, prueba, fecha, resultado, nivel, pasada) "
         f"select (v->>0)::uuid, 'yoyo', '{fecha}', v->>1, (v->>2)::smallint, (v->>3)::smallint "
         f"from jsonb_array_elements({json_sql(filas['yoyo'])}) v;\n",
         "select jsonb_build_object("
         "'juveniles_en_division', (select jsonb_object_agg(slug, n) from (select d.slug, count(*) n from public.division_integrantes di "
         "  join public.divisiones d on d.id = di.division_id where di.hasta is null group by d.slug) x), "
         f"'tests_fuerza_{fecha}', (select count(*) from public.fuerza_tests where fecha_test = '{fecha}'), "
         f"'pesajes_{fecha}', (select count(*) from public.pesos where fecha = '{fecha}'), "
         "'yoyo', (select count(*) from public.resistencia_tests), "
         "'perfiles', (select count(*) from public.perfiles), "
         "'jugadores_activos', (select count(*) from public.perfiles where rol = 'jugador' and estado = 'activo')"
         ") as conteos;\n",
         "commit;\n" if modo == "real" else "rollback;\n"]
    return "".join(p)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("excel")
    ap.add_argument("--modo", choices=["simulacro", "real"], default="simulacro")
    ap.add_argument("--confirmo", action="store_true")
    args = ap.parse_args()
    if args.modo == "real" and not args.confirmo:
        sys.exit("--modo real guarda los datos en la base real: agregá --confirmo.")

    dec_path = AQUI / "juveniles_decisiones.json"
    decisiones = json.loads(dec_path.read_text(encoding="utf-8")) if dec_path.exists() else {}

    regs, fecha = registros_del_excel(leer_excel(args.excel))
    base = leer_base()
    filas, informe = armar(regs, base, decisiones)

    print(f"Fecha de los tests: {fecha}")
    print(f"Personas nuevas: {len(informe['nuevos'])} · ya en la base: {len(informe['existentes'])} · sin crear (sin datos): {informe['sin_crear']}")
    for k in ("divisiones", "altura", "pesos", "fuerza", "yoyo"):
        print(f"  {k}: {len(filas[k])}")
    for a in informe["advertencias"]:
        print("  AVISO:", a)

    salida = AQUI / "salida"
    salida.mkdir(exist_ok=True)
    archivo = salida / f"juveniles_{args.modo}.sql"
    archivo.write_text(construir_sql(filas, fecha, args.modo), encoding="utf-8")
    filas_res = consulta(str(archivo), solo_lectura=False)
    print("Resultado en la base" + (" (simulacro: no se guardó nada)" if args.modo == "simulacro" else "") + ":")
    print(json.dumps(filas_res[0]["conteos"] if filas_res else filas_res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
