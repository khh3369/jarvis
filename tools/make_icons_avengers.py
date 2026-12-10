#!/usr/bin/env python3
"""알파 에이전트 v1.6.1 — 어벤져스 로고에서 앱 아이콘 세트를 만듭니다.

원본: downloads/alpha-avengers-logo.png (1254×1254, 어벤져스 'A' + 에메랄드 에너지 링)
- 이미지 둘레의 회색 프레임·검은 여백을 잘라내고(#06120D 계열 배경으로 다시 채움),
  사각형·둥근 사각형·원형 마스크 어디서든 깔끔하게 보이도록 다시 합성합니다.
- 웹/PWA(512·192·maskable·favicon·apple-touch·brand-mark·brand-orb·icon.svg)
- Android(ic_launcher · ic_launcher_round · ic_launcher_foreground)

실행: python3 tools/make_icons_avengers.py
"""
import base64
import io
import os

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WEB = os.path.join(ROOT, "web", "icons")
AND = os.path.join(ROOT, "android", "app", "src", "main", "res")
SRC = os.path.join("/workspace", "downloads", "alpha-avengers-logo.png")
os.makedirs(WEB, exist_ok=True)

S = 1024
DEEP = (6, 18, 13)        # #06120D — 새 아이콘 바탕
DEEP_2 = (13, 46, 35)     # 가운데 은은한 에메랄드
MINT = (111, 227, 188)

# 원본에서 프레임(회색 테두리·검은 모서리)을 뺀 안쪽 정사각형
BOX = (126, 130, 1126, 1130)


def _radial(size, power=1.5):
    g = Image.radial_gradient("L").resize((size, size), Image.BICUBIC)
    return g.point(lambda v: int(((255 - v) / 255.0) ** power * 255))


def background(size):
    """#06120D 바탕 + 가운데 은은한 에메랄드 + 위쪽 빛 번짐."""
    img = Image.new("RGBA", (size, size), DEEP + (255,))
    glow = Image.new("RGBA", (size, size), DEEP_2 + (255,))
    img = Image.composite(glow, img, _radial(size, 1.55))
    top = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    td = ImageDraw.Draw(top)
    for i in range(60):
        a = int(9 * (1 - i / 60.0))
        y = int(size * 0.02 + i * size * 0.005)
        td.ellipse([-size * 0.25, y - size * 0.2, size * 1.25, y + size * 0.2], fill=MINT + (a,))
    return Image.alpha_composite(img, top)


EMBLEM_RATIO = 0.951   # 크롭 안에서 링이 차지하는 비율


def _emblem_cache():
    """원본에서 어두운 바탕을 투명으로 뺀 문양(링 지름 = EDGE px)."""
    big = 1000
    src = Image.open(SRC).convert("RGB").crop(BOX).resize((big, big), Image.LANCZOS)
    px = src.load()
    alpha = Image.new("L", (big, big), 0)
    ap = alpha.load()
    for y in range(big):
        for x in range(big):
            r, g, b = px[x, y]
            l = (r + g + b) / 3.0
            a = 0.0 if l <= 11 else min(1.0, (l - 11) / 17.0)
            ap[x, y] = int((a ** 0.8) * 255)
    out = src.convert("RGBA")
    out.putalpha(alpha)
    return out


_EMBLEM = None


def emblem(diameter):
    """링 지름이 diameter 가 되게 문양만 잘라 돌려줍니다."""
    global _EMBLEM
    if _EMBLEM is None:
        _EMBLEM = _emblem_cache()
    box = int(round(_EMBLEM.size[0] * EMBLEM_RATIO))
    side = int(box * 1.06)
    off = (_EMBLEM.size[0] - side) // 2
    cut = _EMBLEM.crop((off, off, off + side, off + side))
    px = int(round(diameter * side / box))   # 링 지름이 정확히 diameter
    return cut.resize((px, px), Image.LANCZOS)


def compose(size_out, scale, round_=False, square=False, radius_ratio=0.225, bg=True):
    """scale = 아이콘 한 변에서 문양(링 지름)이 차지하는 비율."""
    img = background(S) if bg else Image.new("RGBA", (S, S), (0, 0, 0, 0))
    inner = int(S * scale)
    c = emblem(inner)
    img.alpha_composite(c, ((S - c.size[0]) // 2, (S - c.size[1]) // 2))
    if round_:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, S, S], fill=255)
        out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        img = out
    elif not square:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * radius_ratio), fill=255)
        out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        img = out
    return img.resize((size_out, size_out), Image.LANCZOS)


def foreground(size_out, scale=0.62):
    """Android adaptive foreground — 배경을 투명하게 빼고 문양만."""
    inner = int(S * scale)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.alpha_composite(emblem(inner), ((S - inner) // 2, (S - inner) // 2))
    return out.resize((size_out, size_out), Image.LANCZOS)


WEB_TARGETS = [
    # name, size, 링 지름 비율, round, square, radius
    ("icon-512.png", 512, 0.84, False, False, 0.225),
    ("icon-maskable-512.png", 512, 0.72, False, True, 0.0),
    ("icon-192.png", 192, 0.84, False, False, 0.225),
    ("favicon-64.png", 64, 0.90, False, False, 0.23),
    ("apple-touch-icon.png", 180, 0.80, False, True, 0.0),
    ("brand-mark-96.png", 96, 0.88, False, False, 0.26),
    ("brand-orb-192.png", 192, 0.90, True, False, 0.0),
]

DENSITIES = [("mdpi", 48, 108), ("hdpi", 72, 162), ("xhdpi", 96, 216),
             ("xxhdpi", 144, 324), ("xxxhdpi", 192, 432)]


def write_svg():
    """icon.svg — 192px PNG 를 그대로 담아 어떤 브라우저에서도 같은 그림."""
    buf = io.BytesIO()
    compose(192, 0.84, radius_ratio=0.225).save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" width="192" height="192" '
        'role="img" aria-label="알파 에이전트">\n'
        "  <!-- 어벤져스 A + 에메랄드 에너지 링 · v1.6.1 -->\n"
        '  <image width="192" height="192" href="data:image/png;base64,' + b64 + '"/>\n'
        '</svg>\n'
    )
    with open(os.path.join(WEB, "icon.svg"), "w", encoding="utf-8") as f:
        f.write(svg)


def main():
    for name, size, scale, round_, square, radius in WEB_TARGETS:
        img = compose(size, scale, round_=round_, square=square, radius_ratio=radius)
        img.save(os.path.join(WEB, name), optimize=True)
    for dens, legacy, fg in DENSITIES:
        d = os.path.join(AND, "mipmap-" + dens)
        os.makedirs(d, exist_ok=True)
        compose(legacy, 0.84).save(os.path.join(d, "ic_launcher.png"), optimize=True)
        compose(legacy, 0.76, round_=True).save(os.path.join(d, "ic_launcher_round.png"), optimize=True)
        foreground(fg).save(os.path.join(d, "ic_launcher_foreground.png"), optimize=True)
    write_svg()
    print("어벤져스 아이콘 ->", WEB, "· android mipmap-* / ic_launcher_foreground")


if __name__ == "__main__":
    main()
