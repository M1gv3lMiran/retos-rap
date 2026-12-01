#!/usr/bin/env python3
# =============================================================================
# Reto 04 MCCE - PIR-04 "Cual fue el vector de entrada?"
# Flag: T4C{m4cr0_st4g3r_b4s364_0culto}
# =============================================================================
#
# Dos partes:
#  1) Cabeceras del correo (correo_con_carga.eml) -> acreditar el spoofing.
#  2) Adjunto .docm con macro VBA -> recuperar la config del 2o estadio.
#     El marcador de esa config es la flag.
#
# ANALISIS 100% ESTATICO (es evidencia): NO se abre el .docm en Word ni se
# ejecuta la macro. Se extrae con olevba y se reimplementa la decodificacion.
#
# La macro: ensambla una cadena por trozos -> StrReverse (invierte) ->
# decodifica base64 (MSXML2 bin.base64) -> escribe en %TEMP%\svc_upd.dat.
#
# Uso:
#   python3 -I resolver_reto04.py              # usa la cadena embebida
#   python3 -I resolver_reto04.py Aviso_Operaciones_MLI.docm  # extrae la cadena del docm con olevba
# =============================================================================

import sys, re, base64

# Cadena tal cual aparece concatenada en la macro VBA (Module1):
CADENA_EMBEBIDA = (
    "==gCulmZgMiC99GdsV3Yw8FN2Mzc0I2XyNzZ0Q3cfBjcjRTb7NENUBSP"
    "gACIy9GZhNmch1mCyVGdhRGcVNmb5NFbhZXYOxFbhJ2bsdEI9ACIgACI"
    "ggXZ0VXbKQzN3ATLHxUQtkETNBSPgACZhRWa05WZklmCwATOg0DIg8Gb"
    "hZnclRnbppQZsBXbhhXZuEGdsVGZtMXZ0J3bwNnbhJHdu4GZjBSPgACI"
    "gACIsFmbhNmCt0SLgkCZhRWasFmbvl2YuVnZg4WazBCLhRWYsVXbpNHK"
    "gIDIvlGZhR3clBSZkBibvl2YhJXdnlmZu92Yg0SLtAyI"
)

def cadena_desde_docm(ruta):
    """Extrae las piezas s = s & "..." de la macro con olevba."""
    from oletools.olevba import VBA_Parser
    vp = VBA_Parser(ruta)
    codigo = "\n".join(c for (_, _, _, c) in vp.extract_macros())
    piezas = re.findall(r's\s*=\s*s\s*&\s*"([^"]*)"', codigo)
    return "".join(piezas)

def decodificar(cadena):
    rev = cadena[::-1]                      # StrReverse
    pad = (-len(rev)) % 4
    data = base64.b64decode(rev + "=" * pad)
    return data.decode("utf-8", "replace")

def main():
    if len(sys.argv) > 1:
        cadena = cadena_desde_docm(sys.argv[1])
    else:
        cadena = CADENA_EMBEBIDA
    cfg = decodificar(cadena)
    print(cfg)
    m = re.search(r'(T4C\{[^}]*\})', cfg)
    if m:
        print("\n>>> FLAG:", m.group(1))

if __name__ == "__main__":
    main()
