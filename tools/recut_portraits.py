"""立ち絵（白背景の元絵 art-src/v2/<子>_<表情>.webp）だけを切り抜き直して、バストアップも作り直す。
tools/import_v2.py の全部（盤面の絵まで）をやり直さずに、立ち絵だけ直したいときに使う。

2026-12-20 「リリィの髪の毛、ちゃんと切り抜けてなくて、背景の白が見えてる」:
cut_white（tools/import_v2.py）のすき間の見分け方を作り直したので、リリィ・ノエル・セシルを切り直した。
ミーナは tools/recolor_mina.py で色を塗り替えた絵なので、ここでは扱わない。

使い方: python tools/recut_portraits.py [lily noel cecil]
出力: art/portrait_<子>*.webp（全身・高さ 640px）と art/bust/portrait_<子>*.webp（ゲームで使うバストアップ）
"""
import sys
from pathlib import Path

from PIL import Image

from import_v2 import FACES, PORTRAIT_H, SRC, OUT, cut_white
import make_busts

DEFAULT = ("lily", "noel", "cecil")


def main(names) -> None:
    for g in names:
        if g == "mina":
            print("ミーナは tools/recolor_mina.py で作り直してください"); continue
        for face, suf in FACES.items():
            p = SRC / f"{g}_{face}.webp"
            if not p.exists():
                continue
            im = cut_white(Image.open(p))
            im = im.resize((round(im.width * PORTRAIT_H / im.height), PORTRAIT_H), Image.LANCZOS)
            dst = OUT / f"portrait_{g}{suf}.webp"
            im.save(dst, quality=88, method=6)
            print(dst.name, make_busts.bust(dst))


if __name__ == "__main__":
    main(sys.argv[1:] or DEFAULT)
