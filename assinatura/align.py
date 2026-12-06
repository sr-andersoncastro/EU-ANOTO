import zipfile, struct, sys
# Alinha o APK (zipalign) e acrescenta o classes.dex. Uso: align.py entrada saida classes.dex
src, dst, dex = sys.argv[1], sys.argv[2], sys.argv[3]
zin = zipfile.ZipFile(src)
with open(dst, "wb") as f:
    zout = zipfile.ZipFile(f, "w")
    def put(zi, data):
        n = zipfile.ZipInfo(zi.filename, zi.date_time)
        n.compress_type = zi.compress_type
        n.external_attr = zi.external_attr
        n.create_system = zi.create_system
        if zi.compress_type == zipfile.ZIP_STORED:
            off = f.tell() + 30 + len(zi.filename.encode())
            pad = (-off) % 4
            if pad:
                n.extra = b"\x00" * pad if pad < 4 else struct.pack("<HH", 0xD935, pad - 4) + b"\x00" * (pad - 4)
        zout.writestr(n, data)
    for zi in zin.infolist():
        put(zi, zin.read(zi.filename))
    nz = zipfile.ZipInfo("classes.dex", (2026, 1, 1, 0, 0, 0))
    nz.compress_type = zipfile.ZIP_STORED
    put(nz, open(dex, "rb").read())
    zout.close()
print("alinhado")
