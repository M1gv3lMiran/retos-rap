#!/usr/bin/env python3
# =============================================================================
# Reto F2 (flash) - "Contenedor fantasma"  ·  PRNG débil sembrado con el reloj
# Flag: T4C{m3rs3nn3_tw1st3r_s33d_d3b1l}
# =============================================================================
#
# El appliance NO usa el CSPRNG del sistema: deriva TODO su material del
# generador por defecto del lenguaje (Python `random` = Mersenne Twister),
# reseed en cada arranque a partir del RELOJ. Del mismo stream salen, en orden:
#     nonce = random.getrandbits(64)         (publicado en la cabecera)
#     key   = 32 bytes (getrandbits(8)*32)   (AES-256)
#     iv    = 16 bytes (getrandbits(8)*16)   (también escrito en la cabecera)
#
# Cabecera del .bin:
#   0  8  magia  "GHOSTC1\0"
#   8  8  nonce  uint64 big-endian   <-- ORÁCULO para hallar la semilla
#   16 16 IV     AES-CBC             <-- 2º oráculo (confirma el esquema)
#   32 4  longitud del claro (uint32 BE)
#   36 .. cuerpo AES-256-CBC (PKCS7)
#
# Ataque: fuerza bruta de la semilla (segundos enteros) en la ventana de 4 h
# del hallazgo (14400 candidatos). Para cada semilla, reseed y comprobar si
# getrandbits(64) == nonce publicado. Con la semilla, reproducir key+iv y
# descifrar. El claro es un ZIP con la llave en llave_conciliacion.txt.
#
# (La nota del "padding oracle" del enunciado es una distracción: no hay
#  servicio que acepte el contenedor; con el PRNG débil se saca la clave.)
#
# Uso:  python3 -I resolver_reto_F2.py
# =============================================================================

import datetime, random, zipfile, io, re, sys
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

BIN = "contenedor_fantasma.bin"
# Ventana del hallazgo (UTC), de METADATOS.txt
VENTANA = ("2026-02-13T22:00:00Z", "2026-02-14T02:00:00Z")

def u(s):
    return int(datetime.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ")
               .replace(tzinfo=datetime.timezone.utc).timestamp())

def main():
    blob = open(BIN, "rb").read()
    assert blob[:8] == b"GHOSTC1\x00", "magia inesperada"
    nonce = int.from_bytes(blob[8:16], "big")
    iv    = blob[16:32]
    ptlen = int.from_bytes(blob[32:36], "big")
    body  = blob[36:]

    T0, T1 = u(VENTANA[0]), u(VENTANA[1])
    print(f"[*] nonce publicado = {nonce:#018x}   ventana = {T1-T0}s")

    seed = None
    for s in range(T0, T1 + 1):
        if random.Random(s).getrandbits(64) == nonce:
            seed = s
            break
    if seed is None:
        sys.exit("[!] semilla no encontrada en la ventana")
    print(f"[+] semilla = {seed}  ({datetime.datetime.utcfromtimestamp(seed)} UTC)")

    r = random.Random(seed)
    r.getrandbits(64)                                   # nonce (ya validado)
    key = bytes(r.getrandbits(8) for _ in range(32))    # AES-256
    iv_gen = bytes(r.getrandbits(8) for _ in range(16))
    assert iv_gen == iv, "el IV generado no coincide con la cabecera"
    print(f"[+] key = {key.hex()}")

    d = Cipher(algorithms.AES(key), modes.CBC(iv)).decryptor()
    pt = d.update(body) + d.finalize()
    pad = pt[-1]
    if 1 <= pad <= 16 and pt[-pad:] == bytes([pad]) * pad:
        pt = pt[:-pad]
    pt = pt[:ptlen]

    print(f"[+] claro descifrado = {len(pt)} bytes, empieza por {pt[:4]!r} (ZIP)")
    z = zipfile.ZipFile(io.BytesIO(pt))
    print("[+] ficheros en el contenedor:", z.namelist())
    for name in z.namelist():
        data = z.read(name).decode("utf-8", "replace")
        m = re.search(r"T4C\{[^}]*\}", data)
        if m:
            print(f"\n>>> FLAG en {name}: {m.group(0)}")

if __name__ == "__main__":
    main()
