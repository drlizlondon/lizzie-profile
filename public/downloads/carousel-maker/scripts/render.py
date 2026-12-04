#!/usr/bin/env python3
"""Carousel Maker renderer. Pillow and the standard library only. No network.

Usage: python3 render.py <post.json> <out_dir>
Exit codes: 0 rendered, 2 a content problem the AI can fix (lines start FIX:), 1 anything else.
"""
import glob
import json
import os
import re
import sys
import zipfile

W, H = 1080, 1350
MARGIN = 96
TEXT_W = W - 2 * MARGIN  # 888
FONT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fonts")
HEX = re.compile(r"^#[0-9A-Fa-f]{6}$")


def _resample():
    from PIL import Image
    return getattr(getattr(Image, "Resampling", Image), "LANCZOS")


def font(name, size):
    from PIL import ImageFont
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def luminance(c):
    def ch(v):
        v = v / 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = c
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def contrast(a, b):
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def wrap(text, fnt, width):
    """Greedy word wrap. Returns (lines, ok). ok is False if a single word is wider than width."""
    words = text.split()
    lines, cur, ok = [], "", True
    for w in words:
        if fnt.getlength(w) > width:
            ok = False
        trial = w if not cur else cur + " " + w
        if cur and fnt.getlength(trial) > width:
            lines.append(cur)
            cur = w
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines, ok


def layout(headline, body, photo_slide, is_first):
    """Find a headline size where the block fits. Returns dict or None."""
    if photo_slide:
        start, minimum, max_lines, max_h = 96, 56, 4, 370
        body = ""
    else:
        start, minimum, max_lines, max_h = 120, 64, (5 if is_first else 4), 960
    body_lines = []
    if body:
        body_lines, body_ok = wrap(body, font("Poppins-Medium.ttf", 40), TEXT_W)
        if not body_ok:
            return None
    size = start
    while size >= minimum:
        fnt = font("InstrumentSerif-Regular.ttf", size)
        lines, ok = wrap(headline, fnt, TEXT_W)
        lh = int(round(size * 1.08))
        h = len(lines) * lh
        if body_lines:
            h += 40 + len(body_lines) * 56
        if ok and len(lines) <= max_lines and h <= max_h:
            return {"size": size, "lh": lh, "lines": lines, "body": body_lines, "h": h}
        size -= 4
    return None


def load_photo(path):
    from PIL import Image, ImageOps
    img = Image.open(path)
    if img.format not in ("JPEG", "PNG", "MPO", "WEBP"):
        raise ValueError("format")
    img.load()
    img = ImageOps.exif_transpose(img).convert("RGB")
    return ImageOps.fit(img, (W, 700), method=_resample(), centering=(0.5, 0.5))


def validate(post, base_dir):
    problems = []
    brand = post.get("brand") or {}
    slides = post.get("slides") or []
    n = len(slides)
    if not 3 <= n <= 7:
        problems.append("FIX: use 3 to 7 slides (you sent %d)." % n)
    for i, s in enumerate(slides, 1):
        if not str(s.get("headline", "")).strip():
            problems.append("FIX: slide %d has no headline." % i)
    if not str(brand.get("name", "")).strip():
        problems.append("FIX: brand name is missing.")
    colours = {}
    for field in ("background", "text", "accent"):
        v = str(brand.get(field, ""))
        if HEX.match(v):
            colours[field] = rgb(v)
        else:
            problems.append("FIX: colour %s must look like #1F1F24." % field)
    if len(colours) == 3:
        r = contrast(colours["text"], colours["background"])
        if r < 4.5:
            problems.append("FIX: the text colour is too close to the background (contrast %.1f, needs 4.5). Pick a darker or lighter text colour." % r)
        r = contrast(colours["accent"], colours["background"])
        if r < 3.0:
            problems.append("FIX: the accent colour is too close to the background (contrast %.1f, needs 3.0). Pick a darker or lighter accent colour." % r)
    photo_img = None
    photo = str(post.get("photo", "") or "")
    if photo:
        p = photo if os.path.isabs(photo) else os.path.join(base_dir, photo)
        if not os.path.isfile(p):
            problems.append("FIX: photo file not found: %s." % photo)
        else:
            try:
                photo_img = load_photo(p)
            except Exception:
                problems.append("FIX: the photo must be a JPG or PNG. Ask the user to export it as JPG or send a screenshot of it.")
        if slides and str(slides[0].get("body", "")).strip():
            problems.append("FIX: slide 1 has a photo, so it can only carry a headline. Move the body to slide 2.")
    footer = str(brand.get("name", "")).strip()
    if str(brand.get("handle", "")).strip():
        footer += " · " + str(brand["handle"]).strip()
    if footer and font("Poppins-Medium.ttf", 28).getlength(footer) > TEXT_W:
        problems.append("FIX: the page name and handle are too long to fit on one line. Shorten them.")
    layouts = []
    if not problems:
        for i, s in enumerate(slides, 1):
            ps = bool(photo_img) and i == 1
            lay = layout(str(s.get("headline", "")).strip(), str(s.get("body", "") or "").strip(), ps, i == 1)
            if lay is None:
                problems.append("FIX: slide %d has too many words to fit. Shorten the headline or the body." % i)
            layouts.append(lay)
    return problems, colours, photo_img, layouts, footer


def blend(fg, bg, a):
    return tuple(int(round(a * f + (1 - a) * b)) for f, b in zip(fg, bg))


def draw_slide(i, s, colours, photo_img, lay, footer):
    from PIL import Image, ImageDraw
    bg, tx, ac = colours["background"], colours["text"], colours["accent"]
    img = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(img)
    photo_slide = photo_img is not None and i == 1
    kicker = str(s.get("kicker", "") or "").strip()
    if photo_slide:
        img.paste(photo_img, (0, 0))
        if kicker:
            d.text((MARGIN, 750), kicker, font=font("Poppins-SemiBold.ttf", 30), fill=ac, anchor="la")
        top = 800 + (370 - lay["h"]) // 2
    else:
        d.rectangle([96, 96, 192, 106], fill=ac)
        if kicker:
            d.text((MARGIN, 150), kicker, font=font("Poppins-SemiBold.ttf", 30), fill=ac, anchor="la")
        top = 210 + (960 - lay["h"]) // 2
    hf = font("InstrumentSerif-Regular.ttf", lay["size"])
    y = top
    for line in lay["lines"]:
        d.text((MARGIN, y), line, font=hf, fill=tx, anchor="la")
        y += lay["lh"]
    if lay["body"]:
        y += 40
        bf = font("Poppins-Medium.ttf", 40)
        for line in lay["body"]:
            d.text((MARGIN, y), line, font=bf, fill=tx, anchor="la")
            y += 56
    d.text((MARGIN, 1254), footer, font=font("Poppins-Medium.ttf", 28), fill=blend(tx, bg, 0.7), anchor="lb")
    return img


def main(argv):
    if len(argv) != 3:
        print("Usage: python3 render.py <post.json> <out_dir>")
        return 1
    post_path, out_dir = argv[1], argv[2]
    try:
        with open(post_path, encoding="utf-8") as f:
            post = json.load(f)
    except (OSError, ValueError) as e:
        print("FIX: post.json could not be read as JSON (%s)." % e)
        return 2
    base = os.path.dirname(os.path.abspath(post_path))
    problems, colours, photo_img, layouts, footer = validate(post, base)
    if problems:
        for p in problems:
            print(p)
        return 2
    from PIL import Image
    os.makedirs(out_dir, exist_ok=True)
    for pat in ("slide-*.png", "contact-sheet.png", "caption.txt", "carousel.zip"):
        for old in glob.glob(os.path.join(out_dir, pat)):
            os.remove(old)
    slides = post["slides"]
    names, imgs = [], []
    for i, s in enumerate(slides, 1):
        img = draw_slide(i, s, colours, photo_img, layouts[i - 1], footer)
        name = "slide-%02d.png" % i
        img.save(os.path.join(out_dir, name), "PNG")
        names.append(name)
        imgs.append(img)
    with open(os.path.join(out_dir, "caption.txt"), "wb") as f:
        f.write(str(post.get("caption", "")).encode("utf-8"))
    tw, th, gap, border = 270, 338, 12, 12
    sheet = Image.new("RGB", (2 * border + len(imgs) * tw + (len(imgs) - 1) * gap, 2 * border + th), (255, 255, 255))
    for k, im in enumerate(imgs):
        sheet.paste(im.resize((tw, th), _resample()), (border + k * (tw + gap), border))
    sheet.save(os.path.join(out_dir, "contact-sheet.png"), "PNG")
    with zipfile.ZipFile(os.path.join(out_dir, "carousel.zip"), "w", zipfile.ZIP_DEFLATED) as z:
        for name in names + ["caption.txt"]:
            z.write(os.path.join(out_dir, name), name)
    print("RENDERED %d slides to %s" % (len(slides), out_dir))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv))
    except SystemExit:
        raise
    except Exception as e:  # anything else is exit 1
        print("ERROR: %s" % e)
        sys.exit(1)
