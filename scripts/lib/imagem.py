"""Converte a foto de um produto para WebP de até 720 pixels: python3 imagem.py ORIGEM DESTINO"""
import sys
from PIL import Image

foto = Image.open(sys.argv[1]).convert("RGB")
foto.thumbnail((720, 720))
foto.save(sys.argv[2], "WEBP", quality=80, method=6)
print(f"{foto.width}x{foto.height}")
