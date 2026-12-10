#!/usr/bin/env python3
"""알파 에이전트 — 앱 아이콘 생성 (딥그린 · 에메랄드 · 웜화이트 '알파(A)' 모노그램).

허브에서 보이는 'A' 모노그램과 궤도(orbit)를 하나의 심볼로 묶었습니다.
"A"는 Alpha(시작·중심)를, 궤도는 흩어진 AI를 하나로 모으는 길을 뜻합니다.
외부 도구 없이 PIL 로 그립니다. (v1.6.0)

실행: python3 tools/make_icons_alpha.py
"""
import math
import os

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, "..", "web", "icons")
AND = os.path.join(HERE, "..", "android", "app", "src", "main", "res")
os.makedirs(WEB, exist_ok=True)

S = 1024
DEEP = (7, 26, 19)
DEEP_2 = (11, 46, 32)
EMERALD = (16, 163, 127)
MINT = (111, 227, 188)
WARM = (247, 247, 245)


def radial_mask(size, power=1.6):
    g = Image.radial_gradient("L").resize((size, size), Image.BICUBIC)
    return g.point(lambda v: int(((255 - v) / 255.0) ** power * 255))


def background(size, radius_ratio=0.225, maskable=False):
    img = Image.new("RGBA", (size, size), DEEP + (255,))
    glow = Image.new("RGBA", (size, size), DEEP_2 + (255,))
    img = Image.composite(glow, img, radial_mask(size, 1.35))
    top = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    td = ImageDraw.Draw(top)
    for i in range(90):
        a = int(14 * (1 - i / 90.0))
        y = int(size * 0.02 + i * size * 0.006)
        td.ellipse([-size * 0.2, y - size * 0.22, size * 1.2, y + size * 0.22], fill=EMERALD + (a,))
    img = Image.alpha_composite(img, top)
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    if maskable:
        md.rectangle([0, 0, size, size], fill=255)
    else:
        md.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def stroke(d, pts, w, fill):
    """둥근 끝·둥근 이음의 굵은 선."""
    d.line(pts, fill=fill, width=w, joint="curve")
    r = w / 2.0
    for x, y in (pts[0], pts[-1]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=fill)


def draw_mark(img, cx, cy, unit, with_glow=True):
    """unit = 'A' 글자 높이의 절반 (심볼 기준 반지름)."""
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    # 궤도 — 얇은 링 + 밝은 호 + 위성
    ring_r = unit * 2.02
    ring_w = max(2, int(unit * 0.075))
    d.ellipse([cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r], outline=MINT + (78,), width=ring_w)
    for a0, a1, al in ((-96, 44, 60), (-80, 44, 120), (-58, 44, 210)):
        d.arc([cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r], start=a0, end=a1,
              fill=MINT + (al,), width=ring_w)
    ang = math.radians(-58)
    px, py = cx + ring_r * math.cos(ang), cy + ring_r * math.sin(ang)
    nr = unit * 0.155
    d.ellipse([px - nr, py - nr, px + nr, py + nr], fill=MINT + (255,))
    d.ellipse([px - nr * 0.46, py - nr * 0.46, px + nr * 0.46, py + nr * 0.46], fill=WARM + (255,))

    # A 모노그램
    w = int(unit * 0.36)
    apex = (cx, cy - unit * 1.00)
    left = (cx - unit * 0.72, cy + unit * 0.86)
    right = (cx + unit * 0.72, cy + unit * 0.86)
    bar_y = cy + unit * 0.30
    # 비율로 교차점 계산
    t = (bar_y - apex[1]) / (left[1] - apex[1])
    bar_l = (apex[0] + (left[0] - apex[0]) * t, bar_y)
    bar_r = (apex[0] + (right[0] - apex[0]) * t, bar_y)

    if with_glow:
        glow = Image.new("RGBA", img.size, (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        stroke(gd, [apex, left], int(w * 1.5), MINT + (55,))
        stroke(gd, [apex, right], int(w * 1.5), MINT + (55,))
        glow = glow.filter(ImageFilter.GaussianBlur(unit * 0.22))
        layer = Image.alpha_composite(glow, layer)
        d = ImageDraw.Draw(layer)

    stroke(d, [apex, left], w, WARM + (255,))
    stroke(d, [apex, right], w, WARM + (255,))
    stroke(d, [bar_l, bar_r], int(w * 0.92), WARM + (255,))
    # A 꼭짓점에 작은 에메랄드 심 — '시작점'
    ar = unit * 0.12
    d.ellipse([cx - ar, apex[1] - ar, cx + ar, apex[1] + ar], fill=(16, 128, 96, 255))
    return Image.alpha_composite(img, layer)


def icon(size, maskable=False, round_=False, radius_ratio=0.225, glyph=0.20, glyph_glow=True):
    img = background(S, radius_ratio, maskable)
    img = draw_mark(img, S / 2, S / 2, S * glyph, with_glow=glyph_glow)
    if round_:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, S, S], fill=255)
        out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        img = out
    return img.resize((size, size), Image.LANCZOS)


def foreground(size):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    img = draw_mark(img, S / 2, S / 2, S * 0.185, with_glow=True)
    return img.resize((size, size), Image.LANCZOS)


WEB_TARGETS = [
    ("icon-512.png", 512, False, False, 0.225, 0.20),
    ("icon-maskable-512.png", 512, True, False, 0.0, 0.165),
    ("icon-192.png", 192, False, False, 0.225, 0.20),
    ("favicon-64.png", 64, False, False, 0.225, 0.205),
    ("apple-touch-icon.png", 180, False, False, 0.0, 0.19),
]

DENSITIES = [
    ("mdpi", 48, 108),
    ("hdpi", 72, 162),
    ("xhdpi", 96, 216),
    ("xxhdpi", 144, 324),
    ("xxxhdpi", 192, 432),
]


def main():
    for name, size, maskable, round_, rr, glyph in WEB_TARGETS:
        icon(size, maskable=maskable, round_=round_, radius_ratio=rr, glyph=glyph).save(os.path.join(WEB, name))
    for dens, legacy, fg in DENSITIES:
        d = os.path.join(AND, "mipmap-" + dens)
        os.makedirs(d, exist_ok=True)
        icon(legacy, glyph=0.20).save(os.path.join(d, "ic_launcher.png"))
        icon(legacy, round_=True, glyph=0.20).save(os.path.join(d, "ic_launcher_round.png"))
        foreground(fg).save(os.path.join(d, "ic_launcher_foreground.png"))
    print("알파 에이전트 icons ->", WEB, "· android mipmap-*")


if __name__ == "__main__":
    main()
