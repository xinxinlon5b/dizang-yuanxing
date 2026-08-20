#!/usr/bin/env python3
"""Build a lightweight wood texture from the user's divination-wheel references."""

from __future__ import annotations

import argparse
import colorsys
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    samples: list[tuple[int, int, int]] = []
    for path in sorted(args.source.glob("*.png")):
        image = Image.open(path).convert("RGB")
        image.thumbnail((240, 180))
        for red, green, blue in image.getdata():
            hue, saturation, value = colorsys.rgb_to_hsv(
                red / 255, green / 255, blue / 255
            )
            # Isolate the red-sandalwood body of the wheels and their case.
            if (
                (hue < 0.105 or hue > 0.965)
                and saturation > 0.28
                and 0.15 < value < 0.78
            ):
                samples.append((red, green, blue))

    if not samples:
        raise SystemExit("No sandalwood pixels found in source references")

    samples.sort(key=lambda color: sum(color))
    dark = samples[len(samples) // 7]
    middle = samples[len(samples) // 2]
    light = samples[len(samples) * 6 // 7]

    size = 512
    random.seed(839)
    texture = Image.new("RGB", (size, size), middle)
    pixels = texture.load()
    for y in range(size):
        for x in range(size):
            wave = (
                math.sin(x * 0.065 + math.sin(y * 0.021) * 2.8) * 0.5
                + math.sin(x * 0.018 + y * 0.007) * 0.32
                + math.sin(x * 0.19 + math.sin(y * 0.047)) * 0.18
            )
            grain = random.uniform(-0.13, 0.13)
            blend = max(0.0, min(1.0, 0.5 + wave * 0.32 + grain))
            base = dark if blend < 0.5 else middle
            target = middle if blend < 0.5 else light
            local = blend * 2 if blend < 0.5 else (blend - 0.5) * 2
            pixels[x, y] = tuple(
                round(base[channel] * (1 - local) + target[channel] * local)
                for channel in range(3)
            )

    texture = texture.filter(ImageFilter.GaussianBlur(radius=0.45))
    draw = ImageDraw.Draw(texture, "RGBA")
    for index in range(26):
        y = random.randint(0, size)
        amplitude = random.randint(2, 13)
        points = [
            (
                x,
                y
                + math.sin(x * random.uniform(0.018, 0.045) + index) * amplitude,
            )
            for x in range(0, size + 1, 7)
        ]
        draw.line(
            points,
            fill=(54, 20, 12, random.randint(18, 46)),
            width=random.choice((1, 1, 2)),
        )

    args.output.parent.mkdir(parents=True, exist_ok=True)
    texture.save(args.output, "WEBP", quality=88, method=6)
    print(
        f"wrote {args.output} using {len(samples):,} sampled pixels "
        f"(dark={dark}, middle={middle}, light={light})"
    )


if __name__ == "__main__":
    main()
