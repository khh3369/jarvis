#!/usr/bin/env python3
"""1인 AI 드림팀 아이콘 — 딥그린 바탕에 팀(3점) 마크. 외부 도구 없이 PIL로 생성."""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), "..", "dreamteam", "icons")
os.makedirs(OUT, exist_ok=True)

S = 1024
GREEN = (15, 81, 50, 255)
GREEN_D = (9, 58, 35, 255)
MINT = (196, 232, 208, 255)
WHITE = (255, 255, 255, 255)


def base(size):
    img = Image.new("RGBA", (size, size), GREEN)
    d = ImageDraw.Draw(img)
    # subtle vertical gradient
    for y in range(size):
        t = y / max(1, size - 1)
        r = int(15 + (9 - 15) * t)
        g = int(81 + (58 - 81) * t)
        b = int(50 + (35 - 50) * t)
        d.line([(0, y), (size, y)], fill=(r, g, b, 255))
    return img


def mark(img, size, inset=0.0):
    d = ImageDraw.Draw(img)
    cx = size / 2
    c = size * 0.5
    r = size * 0.085
    top = (cx, size * 0.315)
    left = (size * 0.315, size * 0.655)
    right = (size * 0.685, size * 0.655)
    w = max(2, int(size * 0.022))
    # connectors (Y shape)
    d.line([top, (cx, size * 0.485)], fill=MINT, width=w)
    d.line([(cx, size * 0.485), (size * 0.405, size * 0.61)], fill=MINT, width=w)
    d.line([(cx, size * 0.485), (size * 0.595, size * 0.61)], fill=MINT, width=w)
    for p, fill in ((left, WHITE), (right, WHITE), (top, WHITE)):
        d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=fill)
    # leader dot ring
    d.ellipse([top[0] - r * 1.55, top[1] - r * 1.55, top[0] + r * 1.55, top[1] + r * 1.55],
              outline=MINT, width=max(2, int(size * 0.012)))
    # small arrow up-right (baton pass)
    ax, ay = size * 0.70, size * 0.29
    d.line([(ax - size * 0.055, ay + size * 0.055), (ax, ay)], fill=MINT, width=w)
    d.polygon([(ax + size * 0.012, ay - size * 0.012),
               (ax - size * 0.045, ay + size * 0.004),
               (ax - size * 0.004, ay + size * 0.045)], fill=MINT)


def rounded(img, size, radius_ratio=0.22):
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


master = base(S)
mark(master, S)

# 마스커블 안전영역(80%) 고려: 마크를 살짝 줄인 판
safe = base(S)
small = base(S)
mark(small, S)
# 가운데 80%로 축소해 붙이기
inner = small.resize((int(S * 0.8), int(S * 0.8)), Image.LANCZOS)
safe.paste(base(S), (0, 0))
safe.paste(inner, (int(S * 0.1), int(S * 0.1)))

targets = {
    "icon-512.png": 512,
    "icon-192.png": 192,
    "icon-maskable-512.png": 512,
    "apple-touch-icon.png": 180,
    "favicon-64.png": 64,
}
for name, px in targets.items():
    src = safe if "maskable" in name else master
    img = src.resize((px, px), Image.LANCZOS)
    if "maskable" in name:
        img.save(os.path.join(OUT, name))
    else:
        rounded(img, px).save(os.path.join(OUT, name))

svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="1인 AI 드림팀">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#0f5132"/><stop offset="1" stop-color="#093a23"/></linearGradient></defs>
<rect width="1024" height="1024" rx="226" fill="url(#g)"/>
<g stroke="#c4e8d0" stroke-width="22" stroke-linecap="round" fill="none">
<path d="M512 322 V496"/><path d="M512 496 L414 624"/><path d="M512 496 L610 624"/>
</g>
<circle cx="512" cy="322" r="87" fill="#fff"/>
<circle cx="322" cy="670" r="87" fill="#fff"/>
<circle cx="702" cy="670" r="87" fill="#fff"/>
<circle cx="512" cy="322" r="135" fill="none" stroke="#c4e8d0" stroke-width="12"/>
<g stroke="#c4e8d0" stroke-width="22" stroke-linecap="round" fill="none">
<path d="M664 354 L717 301"/></g>
<path d="M729 289 L729 345 L673 345" fill="none" stroke="#c4e8d0" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
"""
with open(os.path.join(OUT, "icon.svg"), "w", encoding="utf-8") as f:
    f.write(svg)

print("icons:", sorted(os.listdir(OUT)))
