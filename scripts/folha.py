#!/usr/bin/env python3
"""Gera um PNG de uma página HTML usando o Chrome em modo headless.

Uso: python -I scripts/folha.py pagina.html saida.png LARGURA ALTURA
Sai com código 0 somente se o PNG foi criado.
"""
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
TIMEOUT_S = 90


def main(argv):
    if len(argv) != 5:
        print("uso: folha.py pagina.html saida.png LARGURA ALTURA", file=sys.stderr)
        return 2
    pagina = pathlib.Path(argv[1]).resolve()
    saida = pathlib.Path(argv[2]).resolve()
    try:
        largura, altura = int(argv[3]), int(argv[4])
    except ValueError:
        print("LARGURA e ALTURA devem ser inteiros", file=sys.stderr)
        return 2
    if not pagina.is_file():
        print(f"página não encontrada: {pagina}", file=sys.stderr)
        return 2
    if not os.path.isfile(CHROME):
        print(f"Chrome não encontrado: {CHROME}", file=sys.stderr)
        return 2

    saida.parent.mkdir(parents=True, exist_ok=True)
    if saida.exists():
        saida.unlink()
    perfil = tempfile.mkdtemp(prefix="folha-chrome-")
    cmd = [
        CHROME,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--allow-file-access-from-files",
        f"--user-data-dir={perfil}",
        f"--window-size={largura},{altura}",
        f"--screenshot={saida}",
        pagina.as_uri(),
    ]
    try:
        subprocess.run(cmd, timeout=TIMEOUT_S, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, check=False)
    except subprocess.TimeoutExpired:
        print(f"tempo esgotado ({TIMEOUT_S} s)", file=sys.stderr)
        return 1
    finally:
        shutil.rmtree(perfil, ignore_errors=True)

    if not saida.is_file():
        print("PNG não foi criado", file=sys.stderr)
        return 1
    print(f"ok: {saida} ({saida.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
