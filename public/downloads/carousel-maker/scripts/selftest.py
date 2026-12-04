#!/usr/bin/env python3
"""Render the bundled example into a temp folder, check it, clean up."""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import check  # noqa: E402


def main():
    example = os.path.join(HERE, "..", "examples", "example-post.json")
    tmp = tempfile.mkdtemp(prefix="carousel-selftest-")
    try:
        r = subprocess.run([sys.executable, os.path.join(HERE, "render.py"), example, tmp],
                           capture_output=True, text=True)
        if r.returncode != 0:
            print("Self test failed: " + (r.stdout + r.stderr).strip())
            return 1
        with open(example, encoding="utf-8") as f:
            post = json.load(f)
        reason = check.run_checks(post, tmp)
        if reason:
            print("Self test failed: " + reason)
            return 1
        print("Carousel Maker is ready")
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
