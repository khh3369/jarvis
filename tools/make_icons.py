#!/usr/bin/env python3
"""Generate the J.A.R.V.I.S. icons (SVG + PNG) without external tools."""
import math
from PIL import Image, ImageDraw, ImageFilter

OUT = "web/icons"
S = 1024  # master size


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def background(size, maskable=False):
    """Radial dark-blue background."""
    img = Image.new("RGB", (size, size), (2, 4, 8))
    d = ImageDraw.Draw(img)
    cx = cy = size / 2
    maxr = size * 0.72
    steps = 220
    for i in range(steps, 0, -1):
        t = i / steps
        r = maxr * t
        col = lerp((10, 26, 38), (2, 4, 8), t)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)
    # faint grid
    g = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    step = size / 16
    for i in range(17):
        x = i * step
        gd.line([(x, 0), (x, size)], fill=(50, 190, 220, 18), width=1)
        gd.line([(0, x), (size, x)], fill=(50, 190, 220, 18), width=1)
    img = Image.alpha_composite(img.convert("RGBA"), g)
    return img


def reactor(size, scale=1.0, glow=True):
    """Arc-reactor style HUD mark on transparent layer."""
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx = cy = size / 2
    R = size * 0.30 * scale
    cyan = (86, 236, 255, 255)
    cyan_dim = (60, 160, 190, 210)
    amber = (255, 190, 70, 255)

    w = max(2, int(size * 0.012))
    # outer thin ring
    d.arc([cx - R * 1.42, cy - R * 1.42, cx + R * 1.42, cy + R * 1.42],
          0, 360, fill=(70, 200, 230, 120), width=max(1, w // 2))
    # segmented ring
    seg_r = R * 1.22
    segs, gap = 14, 9
    for i in range(segs):
        a0 = i * (360 / segs) + gap / 2
        a1 = (i + 1) * (360 / segs) - gap / 2
        d.arc([cx - seg_r, cy - seg_r, cx + seg_r, cy + seg_r], a0, a1,
              fill=cyan_dim, width=w)
    # main ring
    d.arc([cx - R, cy - R, cx + R, cy + R], 0, 360, fill=cyan, width=w * 2)
    # inner ring
    ir = R * 0.72
    d.arc([cx - ir, cy - ir, cx + ir, cy + ir], 0, 360,
          fill=(86, 236, 255, 190), width=max(1, w // 2))

    # triangle coil
    tri_r = R * 0.66
    pts = [(cx + tri_r * math.sin(math.radians(a)), cy - tri_r * math.cos(math.radians(a)))
           for a in (0, 120, 240)]
    d.polygon(pts, fill=(255, 255, 255, 26))
    d.line(pts + [pts[0]], fill=amber, width=max(2, int(size * 0.011)), joint="curve")

    # core
    core_r = R * 0.215
    d.ellipse([cx - core_r, cy - core_r, cx + core_r, cy + core_r], fill=(190, 250, 255, 255))
    d.ellipse([cx - core_r * 1.9, cy - core_r * 1.9, cx + core_r * 1.9, cy + core_r * 1.9],
              outline=(86, 236, 255, 90), width=max(1, w // 2))

    if glow:
        halo = layer.filter(ImageFilter.GaussianBlur(size * 0.035))
        layer = Image.alpha_composite(halo, layer)
    return layer


def build(size, maskable=False, pad=1.0, rounded=True):
    base = background(size, maskable)
    mark = reactor(size, scale=pad)
    base = Image.alpha_composite(base, mark)
    if not maskable and rounded:
        # rounded-square mask for legacy icons
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            [0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
        base.putalpha(mask)
    return base


build(1024, pad=1.0).resize((512, 512), Image.LANCZOS).save(f"{OUT}/icon-512.png")
build(1024, pad=1.0).resize((192, 192), Image.LANCZOS).save(f"{OUT}/icon-192.png")
build(1024, pad=1.0).resize((180, 180), Image.LANCZOS).save(f"{OUT}/apple-touch-icon.png")
build(1024, maskable=True, pad=0.74, rounded=False).resize((512, 512), Image.LANCZOS).save(
    f"{OUT}/icon-maskable-512.png")
build(1024, pad=1.0).resize((64, 64), Image.LANCZOS).save(f"{OUT}/favicon-64.png")

SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="62%">
      <stop offset="0%" stop-color="#0b2233"/>
      <stop offset="70%" stop-color="#050a10"/>
      <stop offset="100%" stop-color="#020407"/>
    </radialGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="7" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <g filter="url(#glow)" fill="none" stroke="#56ecff">
    <circle cx="256" cy="236" r="118" stroke-width="8"/>
    <circle cx="256" cy="236" r="152" stroke="#3ca0be" stroke-opacity=".55" stroke-width="3"
            stroke-dasharray="16 9"/>
    <circle cx="256" cy="236" r="86" stroke-opacity=".7" stroke-width="3"/>
  </g>
  <polygon points="256,150 330,264 182,264" fill="#ffbe46" fill-opacity=".14"
           stroke="#ffbe46" stroke-width="6" stroke-linejoin="round" filter="url(#glow)"/>
  <circle cx="256" cy="236" r="36" fill="#dffbff" filter="url(#glow)"/>
  <circle cx="256" cy="236" r="66" fill="none" stroke="#56ecff" stroke-opacity=".5" stroke-width="3"/>
</svg>
"""
open(f"{OUT}/icon.svg", "w").write(SVG)
print("icons written")
