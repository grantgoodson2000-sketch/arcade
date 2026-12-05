#!/usr/bin/env python3
"""Draws the arcade's app icons (no extra libraries needed).

Run from the project folder:  python3 tools/make-icons.py
Writes icons/icon-180.png (iPhone home screen), icon-192.png and icon-512.png.
The picture: a purple night-sky background with a big yellow star.
Change the colours below and re-run to restyle it.
"""
import math, os, struct, zlib

TOP = (20, 22, 51)       # background colour at the top
BOTTOM = (60, 36, 110)   # background colour at the bottom
STAR = (255, 210, 60)    # star colour
SAMPLES = 3              # smoothing (higher = smoother edges, slower)


def star_points(cx, cy, outer, inner):
    pts = []
    for i in range(10):
        r = outer if i % 2 == 0 else inner
        a = -math.pi / 2 + i * math.pi / 5
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def inside(x, y, poly):
    hit = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def draw(size):
    # Star sits inside the middle 70% so iOS/Android rounding never cuts it.
    poly = star_points(size / 2, size * 0.53, size * 0.34, size * 0.14)
    rows = []
    for y in range(size):
        t = y / (size - 1)
        bg = [TOP[c] + (BOTTOM[c] - TOP[c]) * t for c in range(3)]
        row = bytearray([0])  # PNG filter byte
        for x in range(size):
            cover = 0
            for sy in range(SAMPLES):
                for sx in range(SAMPLES):
                    if inside(x + (sx + .5) / SAMPLES, y + (sy + .5) / SAMPLES, poly):
                        cover += 1
            k = cover / (SAMPLES * SAMPLES)
            row += bytes(round(bg[c] * (1 - k) + STAR[c] * k) for c in range(3))
        rows.append(bytes(row))
    return rows


def write_png(path, size, rows):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(b"".join(rows), 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
    os.makedirs(out, exist_ok=True)
    for size in (180, 192, 512):
        write_png(os.path.join(out, f"icon-{size}.png"), size, draw(size))
        print(f"icons/icon-{size}.png")
