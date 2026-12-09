#!/usr/bin/env python3
"""JARVIS ONE — 앱 아이콘 생성 (딥그린 → 에메랄드, 세 점이 하나로 모이는 마크)."""
import os, math
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'web', 'icons')
os.makedirs(OUT, exist_ok=True)
S = 1024

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def make(size, maskable=False, radius_ratio=0.23):
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    # 대각선 그라디언트
    grad = Image.new('RGB', (S, S))
    gp = grad.load()
    c1 = (10, 42, 30)      # #0A2A1E
    c2 = (16, 96, 74)      # #10604A
    c3 = (16, 163, 127)    # #10A37F
    for y in range(S):
        for x in range(0, S, 2):
            t = (x / S) * 0.55 + (y / S) * 0.45
            col = lerp(c1, c2, min(1, t * 1.6)) if t < 0.62 else lerp(c2, c3, (t - 0.62) / 0.38)
            gp[x, y] = col
            if x + 1 < S:
                gp[x + 1, y] = col
    mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(mask)
    r = int(S * radius_ratio)
    if maskable:
        md.rectangle([0, 0, S, S], fill=255)
    else:
        md.rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=255)
    img.paste(grad, (0, 0), mask)

    d = ImageDraw.Draw(img)
    cx, cy = S / 2, S / 2
    # 세 점 (아래 둘, 위 하나) → 중심으로 모이는 선
    spread = S * 0.215
    nodes = [(cx - spread, cy + spread * 0.62), (cx + spread, cy + spread * 0.62), (cx, cy - spread * 0.92)]
    lw = int(S * 0.030)
    for nx, ny in nodes:
        d.line([nx, ny, cx, cy], fill=(255, 255, 255, 92), width=lw)
    for nx, ny in nodes:
        rr = S * 0.062
        d.ellipse([nx - rr, ny - rr, nx + rr, ny + rr], fill=(247, 247, 245, 235))
    # 중심 코어
    core = S * 0.115
    d.ellipse([cx - core, cy - core, cx + core, cy + core], fill=(247, 247, 245, 255))
    core2 = S * 0.052
    d.ellipse([cx - core2, cy - core2, cx + core2, cy + core2], fill=(16, 120, 92, 255))
    return img.resize((size, size), Image.LANCZOS)

targets = [
    ('icon-512.png', 512, False, 0.23),
    ('icon-maskable-512.png', 512, True, 0.0),
    ('icon-192.png', 192, False, 0.23),
    ('favicon-64.png', 64, False, 0.23),
    ('apple-touch-icon.png', 180, False, 0.0),
]
for name, size, maskable, rr in targets:
    make(size, maskable, rr if rr else 0.23).save(os.path.join(OUT, name))
print('icons ->', OUT, os.listdir(OUT))
