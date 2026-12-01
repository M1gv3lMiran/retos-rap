#!/usr/bin/env python3
# PIR-12: resuelve estaticamente el implante ARM de la baliza (sin ejecutar).
# main @0x1046e: argc==2, strlen(argv[1])==60, parsea 30 bytes hex -> B[].
# 30 checks (i=0..29): val=B[i] (par) | (B[i]+B[i-1])&0xff (impar);
#   U[i] == ((val ^ T[i]) + 7*i) & 0xff
# Al pasar, emite flag: char[i] = (7*B[i]) ^ ((42+13*i)&0xff).
import struct, sys
BIN = sys.argv[1] if len(sys.argv) > 1 else "implante.elf"
data = open(BIN, "rb").read()
vaddr, foff = 0x101c0, 0x1c0
rd = lambda va, n: data[va - vaddr + foff: va - vaddr + foff + n]
lit = struct.unpack("<I", rd(0x10588, 4))[0]
T_addr = (lit + 0x104c2) & 0xffffffff
tbl = rd(T_addr, 64)
T = list(tbl[:30])
U = list(tbl[32:62])
B = [0] * 30
for i in range(30):
    v = ((U[i] - 7 * i) & 0xff) ^ T[i]
    B[i] = (v & 0xff) if i % 2 == 0 else ((v - B[i - 1]) & 0xff)
print("CODIGO:", "".join("%02x" % b for b in B))
flag = bytes(((7 * B[i]) ^ ((42 + 13 * i) & 0xff)) & 0xff for i in range(30))
print("FLAG:", flag.decode())
