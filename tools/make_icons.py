#!/usr/bin/env python3
"""Erzeugt die App-Icons (eigenes Design: vier farbige Viertelkreise als Wirbel)."""
import math, os
from PIL import Image, ImageDraw

COLORS = ['#e5484d', '#f5c400', '#30a46c', '#3e7bfa']  # rot, gelb, gruen, blau
BG = (20, 24, 38)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'icons')

def make(size, path, rounded=False):
    S = size * 4
    img = Image.new('RGBA', (S, S), BG + (255,))
    d = ImageDraw.Draw(img)
    # dezenter Kreis-Hintergrund
    c = S / 2
    r_bg = S * 0.40
    d.ellipse([c - r_bg, c - r_bg, c + r_bg, c + r_bg], fill=(32, 38, 58, 255))
    R = S * 0.30          # Radius der Viertelkreise
    off = S * 0.075       # Versatz -> Wirbel
    for k, col in enumerate(COLORS):
        start = -90 + 90 * k
        # Versatz senkrecht zur Mittelachse des Segments -> Windrad-Effekt
        mid = math.radians(start + 45 + 90)
        ox, oy = math.cos(mid) * off, math.sin(mid) * off
        bx = c + ox; by = c + oy
        d.pieslice([bx - R, by - R, bx + R, by + R], start, start + 90, fill=col)
    # Mittelpunkt
    rc = S * 0.06
    d.ellipse([c - rc, c - rc, c + rc, c + rc], fill=(255, 255, 255, 255))
    img = img.resize((size, size), Image.LANCZOS)
    img.convert('RGB').save(path, 'PNG', optimize=True)

os.makedirs(OUT, exist_ok=True)
make(192, os.path.join(OUT, 'icon-192.png'))
make(512, os.path.join(OUT, 'icon-512.png'))
make(180, os.path.join(OUT, 'apple-touch-icon.png'))
print('ok')
