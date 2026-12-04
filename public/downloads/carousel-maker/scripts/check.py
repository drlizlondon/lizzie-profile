#!/usr/bin/env python3
"""Check a rendered carousel. Usage: python3 check.py <post.json> <out_dir>"""
import glob
import json
import os
import sys
import zipfile


def run_checks(post, out_dir):
    """Return None when all is well, else a reason string."""
    from PIL import Image
    n = len(post.get("slides", []))
    files = sorted(glob.glob(os.path.join(out_dir, "slide-*.png")))
    if len(files) != n:
        return "found %d slide images, expected %d" % (len(files), n)
    for f in files:
        with Image.open(f) as im:
            if im.size != (1080, 1350):
                return "%s is %dx%d, expected 1080x1350" % (os.path.basename(f), im.size[0], im.size[1])
            if len(set(im.convert("RGB").getdata())) < 2:
                return "%s is blank" % os.path.basename(f)
    cap = os.path.join(out_dir, "caption.txt")
    if not os.path.isfile(cap):
        return "caption.txt is missing"
    with open(cap, "rb") as fh:
        if fh.read() != str(post.get("caption", "")).encode("utf-8"):
            return "caption.txt does not match the caption in post.json"
    zp = os.path.join(out_dir, "carousel.zip")
    if not os.path.isfile(zp):
        return "carousel.zip is missing"
    with zipfile.ZipFile(zp) as z:
        listed = set(z.namelist())
    need = set(os.path.basename(f) for f in files) | {"caption.txt"}
    if not need <= listed:
        return "carousel.zip is missing: " + ", ".join(sorted(need - listed))
    if not os.path.isfile(os.path.join(out_dir, "contact-sheet.png")):
        return "contact-sheet.png is missing"
    return None


def main(argv):
    if len(argv) != 3:
        print("Usage: python3 check.py <post.json> <out_dir>")
        return 1
    try:
        with open(argv[1], encoding="utf-8") as f:
            post = json.load(f)
        reason = run_checks(post, argv[2])
    except Exception as e:
        reason = str(e)
    if reason:
        print("CHECK FAILED: " + reason)
        return 1
    print("CHECK PASSED: %d slides, 1080x1350" % len(post["slides"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
