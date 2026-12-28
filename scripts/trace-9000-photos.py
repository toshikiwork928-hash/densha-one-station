"""参照用の手持ち写真を読む。画像を出力・取得せず、戸当たりと窓の外縁をCSVにする。

python scripts/trace-9000-photos.py 画像のあるディレクトリ > output/edges.csv
python scripts/trace-9000-photos.py 画像のあるディレクトリ 比較用PNGのあるディレクトリ > output/contrast.csv
python scripts/trace-9000-photos.py 画像のあるディレクトリ 比較用PNGのあるディレクトリ --details > output/fittings.csv
画像の出典、向きと初期値の決め方は docs/9000/README.md。
"""
import csv
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def scan(file, flip):
    with Image.open(file) as photo:
        assert photo.width == 1200 and photo.height > 265, file
        pixels = np.asarray(photo.convert("RGB"), dtype=float)
    if flip:
        pixels = pixels[:, ::-1]
    lum = pixels @ np.asarray([.299, .587, .114])
    red, _, blue = pixels[98:160, 365:400].mean(axis=1).T
    # 9002、9010、9014の海側では青空も同じ色差を持つ。明るい空を除いて上帯を拾う。
    line = np.flatnonzero((blue - red > 52) & (red < 100)) + 98
    top = line[line > 110].min()
    orange = np.flatnonzero(red - blue > 45) + 98
    return lum, top, orange.max(), pixels, line.max(), orange.min()


def edges(info, head):
    lum, top, bottom = info[:3]
    # 実写の戸当たりとサッシのおおよその位置。模型の定数は読み込まない。
    doors = [250, 508, 766, 1024] if head else [186, 445, 705, 964]
    windows = ([148, 352, 406, 610, 664, 868, 922, 1126] if head
               else [84, 289, 343, 548, 602, 807, 861, 1066, 1120])
    # 戸の中央付近で縦のゴムが暗く写る位置を探す。
    center = lum[bottom+6:top+119].mean(axis=0)
    result = [x - 5 + center[x-5:x+5].argmin() for x in doors]
    # 隣接する窓の枠を拾わないよう、左右の外縁を別々に探索する。
    grad = np.abs(np.gradient(lum[top+27:top+85], axis=1)).mean(axis=0)
    for x in windows:
        result += [x - 28 + grad[x-28:x-20].argmax(), x + 21 + grad[x+21:x+28].argmax()]
    if head:
        result += ["", ""]
    return result


def contrast(info, measured):
    # 反射、ブラインド、サッシの影も拾う補助測点。実寸のガラス高さとは区別する。
    lum, top = info[:2]
    gradient = np.abs(np.gradient(lum, axis=0))
    for left, right in zip(measured[4::2], measured[5::2]):
        if left == "":
            continue
        profile = gradient[:, left+6:right-5].mean(axis=1)
        upper = profile[top+24:top+40].argmax() + top + 24
        lower = profile[top+72:top+93].argmax() + top + 72
        yield top, upper, lower


def fittings(info, head, doors):
    lum, top, bottom, pixels, blue_end, orange_top = info
    # 方向幕は橙帯を遮る範囲。周囲7pxずつの色差の平均の半分を閾値とする。
    x = 610 if head else 602
    band = pixels[orange_top:bottom+1, x-25:x+26]
    diff = (band[:, :, 0]-band[:, :, 2]).mean(axis=0)
    threshold = np.r_[diff[:7], diff[-7:]].mean() / 2
    left = x-25 + np.flatnonzero(diff[:25] >= threshold).max() + 1
    right = x + np.flatnonzero(diff[25:] >= threshold).min()
    result = [top, blue_end, orange_top, bottom, left, right]
    if head:
        # 乗務員扉ガラスは引き手や乗務員が写り込むため、上半分の外縁を拾う。
        # ガラス→銀枠（明）と銀枠→斜めの青帯（暗）を区別。絶対値だけで拾う場合も併記する。
        gradients = np.gradient(lum[top+36:top+65], axis=1)
        grad, raw = gradients.mean(axis=0), np.abs(gradients).mean(axis=0)
        result.extend([76+grad[76:84].argmin(), 93+grad[93:99].argmax(),
                       76+raw[76:84].argmax(), 93+raw[93:99].argmax()])
        for y in [top+25, top+90]:
            r, _, b = pixels[y-1:y+2, 42:146].mean(axis=0).T
            blue = 42 + np.flatnonzero((b-r > 52) & (r < 105))
            orange = 42 + np.flatnonzero(r-b > 60)
            result.extend([blue.max(), orange.min(), orange.max()])
    else:
        result.extend([""] * 10)
    # 扉左右の暗い筋。レール・ゴム縁等の反射も拾うので、開口の公称寸法とは異なる。
    profile = lum[top+34:top+115].mean(axis=0)
    for d in doors:
        result.extend([d-41+profile[d-41:d-31].argmin(), d+32+profile[d+32:d+42].argmin()])
    return result


def main(folder, renders=None, details=False):
    writer = csv.writer(sys.stdout, lineterminator="\n")
    labels = [f"W{i}_{end}" for i in range(1, 10) for end in ("start", "end")]
    if details:
        assert renders
        writer.writerow(["vehicle", "view", "flip_x", "image", "blue_top", "blue_end", "orange_top",
                         "orange_end", "display_left", "display_right_excluded", "crew_left", "crew_right",
                         "crew_abs_left", "crew_abs_right",
                         "upper_blue_end", "upper_orange_start", "upper_orange_end", "lower_blue_end",
                         "lower_orange_start", "lower_orange_end",
                         *(f"D{i}_{side}" for i in range(1, 5) for side in ("left", "right"))])
    elif renders:
        writer.writerow(["vehicle", "view", "window", "photo_blue", "photo_upper", "photo_lower",
                         "png_blue", "png_upper", "png_lower", "png"])
    else:
        writer.writerow(["vehicle", "view", "flip_x", "D1", "D2", "D3", "D4", *labels, "source"])
    index = 0
    for date, cars in [("2019/04", [9501, 9001, 9002, 9502]),
                       ("2021/05", [9509, 9009, 9010, 9510]),
                       ("2023/04", [9511, 9011, 9812, 9013, 9014, 9512])]:
        for n in cars:
            index += 1
            for view in ("sea", "hill"):
                head = n // 100 == 95
                flip = (view == "hill") != (head and n % 2 == 0)
                photo = scan(folder / f"{n}-{view}.jpg", flip)
                measured = edges(photo, head)
                if renders:
                    name = f"same-N-{index}" if index <= 8 else f"six-N-{index-8}"
                    file = f"{name}-{view}.png"
                    png = scan(renders / file, flip)
                    if details:
                        for label, data in [("photo", photo), ("png", png)]:
                            writer.writerow([n, view, int(flip), label, *fittings(data, head, edges(data, head)[:4])])
                        continue
                    pairs = zip(contrast(photo, measured), contrast(png, measured))
                    for i, (a, b) in enumerate(pairs, 1):
                        writer.writerow([n, view, i, *a, *b, file])
                else:
                    source = f"https://railfile.jp/nankai/car/{date}/{n}.html"
                    writer.writerow([n, view, int(flip), *measured, source])


if __name__ == "__main__":
    args = sys.argv[1:]
    detailed = args[-1:] == ["--details"]
    main(*map(Path, args[:-1] if detailed else args), details=detailed)
