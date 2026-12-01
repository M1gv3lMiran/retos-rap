#!/usr/bin/env python3
# =============================================================================
# Reto PIR-13 MCCE — "Ventana de manipulacion del cable"  ·  Forense / correlacion
# Flag: T4C{<AAAAMMDD>T<HHMMSS>Z_sess_<id>}
# =============================================================================
#
# No hay un unico fichero con la respuesta: hay que CORRELAR varias fuentes y
# descartar los señuelos (accesos nocturnos legitimos + degradacion ambiental).
#
# Criterio de la sesion intrusa:
#   1) origen EXTERNO  (no esta en la red de gestion 10.12.0.0/16), y
#   2) FUERA de toda ventana de mantenimiento aprobada (calendario), y
#   3) bajo esa sesion se tocan parametros que ciegan/degradan el enlace
#      (ganancia del amplificador EDFA, destino de las traps SNMP).
#
# La flag = timestamp de apertura de esa sesion + su identificador.
#
# Uso:  python3 -I resolver_pir13.py            # usa los ficheros de la carpeta
# =============================================================================

import csv, re, ipaddress
from datetime import datetime, timezone

RED_GESTION = ipaddress.ip_network("10.12.0.0/16")

def ts(s):
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)

# --- 1) ventanas de mantenimiento aprobadas ---
ventanas = []
with open("calendario_mantenimiento.csv") as f:
    for row in csv.DictReader(f):
        ventanas.append((ts(row["inicio"]), ts(row["fin"])))

def en_ventana(t):
    return any(a <= t <= b for a, b in ventanas)

# --- 2) sesiones SSH abiertas ---
pat = re.compile(r"(?P<t>\S+) SESION_ABIERTA\s+sesion=(?P<id>\w+)\s+"
                 r"usuario=(?P<u>\S+)\s+origen=(?P<ip>\S+)")
sesiones = {}
for line in open("acceso_ssh.log"):
    m = pat.search(line)
    if not m:
        continue
    ip = m["ip"]
    externa = ipaddress.ip_address(ip) not in RED_GESTION
    sesiones[m["id"]] = dict(t=ts(m["t"]), u=m["u"], ip=ip,
                             externa=externa, fuera=not en_ventana(ts(m["t"])))

# --- 3) cambios de configuracion por sesion ---
PELIGROSOS = ("edfa_ganancia", "traps_snmp")
toca_enlace = {}
with open("cambios_config.log") as f:
    for row in csv.DictReader(f):
        if any(p in row["parametro"] for p in PELIGROSOS):
            toca_enlace.setdefault(row["sesion"], []).append(
                f'{row["parametro"]}: {row["valor_anterior"]} -> {row["valor_nuevo"]}')

# --- veredicto ---
for sid, s in sesiones.items():
    marca = "intrusa" if (s["externa"] and s["fuera"] and sid in toca_enlace) else ""
    print(f'{s["t"]:%Y-%m-%dT%H:%M:%SZ}  sesion={sid}  {s["u"]:12}  '
          f'origen={s["ip"]:16} {"EXTERNA" if s["externa"] else "interna":8} '
          f'{"FUERA-CALENDARIO" if s["fuera"] else "en-ventana":16} {marca}')

intrusa = next(s | {"id": i} for i, s in sesiones.items()
               if s["externa"] and s["fuera"] and i in toca_enlace)
print("\n[+] sabotaje:", "; ".join(toca_enlace[intrusa["id"]]))
flag = f'T4C{{{intrusa["t"]:%Y%m%dT%H%M%S}Z_sess_{intrusa["id"]}}}'
print(">>> FLAG:", flag)
