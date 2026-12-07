#!/usr/bin/env python3
"""Añade un jugador a usuarios.txt sin guardar la contraseña en claro.

Uso:
    python herramientas/crear_usuario.py NOMBRE [COLOR] [FUERZA,VIDA,VELOCIDAD,DEFENSA]

Ejemplo:
    python herramientas/crear_usuario.py lucia "#ff2e43" 1,0,1,0

Pide la contraseña por teclado (no se ve al escribir) y añade la línea
    usuario;sal;hash;color;stats
donde hash = PBKDF2-HMAC-SHA256(contraseña, sal, 100000 iteraciones).
Es el mismo cálculo que hace js/datos.js al iniciar sesión.
"""
import getpass
import hashlib
import os
import re
import sys

RUTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "usuarios.txt")


def linea(usuario, contrasena, color="#f5eaeb", stats="0,0,0,0"):
    sal = os.urandom(16)
    h = hashlib.pbkdf2_hmac("sha256", contrasena.encode("utf-8"), sal, 100000)
    return f"{usuario};{sal.hex()};{h.hex()};{color};{stats}"


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    usuario = sys.argv[1].strip().lower()
    if not re.fullmatch(r"[a-z0-9_\-]{3,20}", usuario):
        sys.exit("El usuario debe tener 3-20 caracteres: letras, números, _ o -")
    color = sys.argv[2] if len(sys.argv) > 2 else "#f5eaeb"
    stats = sys.argv[3] if len(sys.argv) > 3 else "0,0,0,0"
    if os.path.exists(RUTA):
        with open(RUTA, encoding="utf-8") as f:
            if any(l.split(";")[0].lower() == usuario for l in f if l.strip() and not l.startswith("#")):
                sys.exit(f"Ya existe el usuario {usuario}")
    p1 = getpass.getpass("Contraseña: ")
    if len(p1) < 6:
        sys.exit("Mínimo 6 caracteres")
    if getpass.getpass("Repite la contraseña: ") != p1:
        sys.exit("No coinciden")
    with open(RUTA, "a", encoding="utf-8", newline="\n") as f:
        f.write(linea(usuario, p1, color, stats) + "\n")
    print(f"Añadido {usuario} a usuarios.txt")


if __name__ == "__main__":
    main()
