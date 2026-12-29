"""Local orthogonal side photos -> raw edge observations. No downloads, editing, or model import.

python3 scripts/fleet/trace.py docs/fleet/1000/profile.json /path/to/photos > observed.csv
The bounds and seeds belong to the particular series. See docs/fleet/1000.
"""
import argparse
import csv
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def peak(values, seed, radius, minimum=False):
    start = seed - radius
    a = values[start:seed + radius + 1]
    if start < 0 or len(a) != radius * 2 + 1:
        raise ValueError(f"probe leaves frame near {seed}")
    return int(start + (a.argmin() if minimum else a.argmax()))


def measure(path, cfg, role, flip):
    with Image.open(path) as f:
        if f.width != cfg["photoWidth"]:
            raise ValueError(f"unexpected photo width in {path}")
        rgb = np.asarray(f.convert("RGB"), dtype=float)
    if flip:
        rgb = rgb[:, ::-1]
    lum = rgb @ np.asarray([.299, .587, .114])
    x1, x2 = cfg["probeX"]
    red, _, blue = rgb[:, x1:x2].mean(axis=1).T
    start, stop = cfg["blueSearchY"]
    stripe = np.flatnonzero((blue - red > 53) & (red < 110))
    top = int(stripe[(stripe >= start) & (stripe < stop)].min())
    orange = np.flatnonzero((red - blue > 45) & (red > 145))
    start, stop = cfg["skirtAfterBlue"]
    vertical = np.abs(np.diff(lum, axis=0))[:, 344:1044].mean(axis=1)
    bottom = int(top + start + vertical[top + start:top + stop].argmax())
    # All Y coordinates in this file are in the untouched photo, increasing downwards.
    stripe = stripe[(stripe >= top) & (stripe < bottom)]
    orange = orange[(orange >= top) & (orange < bottom)]
    low = stripe[stripe > top + 75]
    upper = orange[orange < top + 48]
    lower = orange[orange > top + 75]
    # The blue seat sticker on 1702 hill also passes the color test. The
    # upper stripe stops before the first orange band, above any windows.
    high = stripe[stripe < upper.min()]
    r = cfg["radius"]
    y1, y2 = cfg["glassBelowBlue"]
    horizontal = np.abs(np.diff(lum[top + y1:top + y2], axis=1)).mean(axis=0)
    seam = lum[top + 23:bottom - 12].mean(axis=0)
    doors = [peak(seam, x, r, True) for x in role["doors"]]
    panes = []
    # An edge at k separates samples k-1 and k. A paired light has one divider,
    # measured between both gradients of the silver centre post.
    edge = lambda x: peak(horizontal, x - 1, r) + 1
    for light in role["lights"]:
        left, right = edge(light[0]), edge(light[-1])
        if len(light) == 2:
            panes.append((left, right))
        else:
            mid = light[1]
            # Look for two distinct sides of a post, even if one edge has more
            # contrast because of a blind or a passenger behind that pane.
            a, b = max(((i, j) for i in range(mid-4, mid+1) for j in range(mid, mid+5)
                        if 2 <= j-i <= 5), key=lambda ij: horizontal[ij[0]-1] + horizontal[ij[1]-1])
            panes.extend([(left, a), (b, right)])
    crew = [edge(x) for x in role.get("crew", [])]
    x1, y1, x2, y2 = cfg["numberBoxAfterBlue"]
    rr, _, bb = rgb[top+y1:top+y2, x1:x2].transpose(2, 0, 1)
    ink = cfg["ink"]
    y, x = np.where((rr < ink["redBelow"]) & (bb - rr > ink["blueMinusRedAbove"]))
    if len(x) < 12 or x.min() == 0 or x.max() == x2-x1-1 or y.min() == 0 or y.max() == y2-y1-1:
        raise ValueError(f"check number mask in {path}")
    bounds = [x.min()+x1, y.min()+top+y1, x.max()+x1+1, y.max()+top+y1+1]
    return [bottom, high.min(), high.max()+1, upper.min(), upper.max()+1,
            low.min(), low.max()+1, lower.min(), lower.max()+1, *bounds,
            *crew, *([""]*(2-len(crew))), *doors, *(p for pair in panes for p in pair)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", type=Path)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    cfg = json.loads(args.profile.read_text(encoding="utf-8"))
    writer = csv.writer(sys.stdout, lineterminator="\n")
    count = max(sum(len(i)-1 for i in v["lights"]) for v in cfg["roles"].values())
    nd = {len(v["doors"]) for v in cfg["roles"].values()}
    if len(nd) != 1:
        raise ValueError("split profiles for different door counts")
    fields = ["car", "view", "flip", "role", "skirt", "blue1", "blue2", "orange1", "orange2",
              "belt1", "belt2", "line1", "line2", "numL", "numT", "numR", "numB", "crewL", "crewR",
              *(f"d{i+1}" for i in range(nd.pop())),
              *(f"w{i+1}{s}" for i in range(count) for s in ("L", "R"))]
    writer.writerow([*fields, "source"])
    for car, (role, trailing) in cfg["cars"].items():
        for view in cfg["views"]:
            path = args.directory / f"{car}-{view}.jpg"
            flip = (view == cfg["reverseView"]) != trailing
            info = measure(path, cfg, cfg["roles"][role], flip)
            record = [car, view, int(flip), role, *info]
            writer.writerow([*record, *([""]*(len(fields)-len(record))), cfg.get("sources", {}).get(car, cfg["source"].format(car=car))])


if __name__ == "__main__":
    main()
