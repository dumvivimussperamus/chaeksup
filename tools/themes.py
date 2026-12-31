# 수집 테마 그림 만들기: 테마 폴더(배경 background.png + items/NN-이름.png 50장)를
# 앱이 쓰는 작은 파일로 줄인다 → assets/themes/<id>/bg.webp, items.webp(10×5 칸), themes.json
# 사용: python tools/themes.py <테마 폴더들이 있는 곳>
import json, os, re, sys
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else "../dist/theme-collections"
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "themes")
CELL, COLS, BG_W, CROP = 128, 10, 1200, 20
# id, 화면 이름, 모으는 것, 세는 말
THEMES = [
    ("fish", "산호 바다", "물고기", "마리"),
    ("dino", "공룡 언덕", "공룡", "마리"),
    ("bug", "풀잎 곤충 마을", "곤충", "마리"),
    ("royal", "공주님의 성 정원", "공주님", "명"),
    ("robot", "로봇 발명 마을", "로봇", "대"),
    ("car", "언덕길 자동차 마을", "자동차", "대"),
]
meta = []
for tid, title, noun, unit in THEMES:
    src = os.path.join(SRC, tid)
    out = os.path.join(OUT, tid)
    os.makedirs(out, exist_ok=True)
    # 배경: 둥근 테두리를 잘라 내고 줄인다
    bg = Image.open(os.path.join(src, "background.png")).convert("RGB")
    w, h = bg.size
    bg = bg.crop((CROP, CROP, w - CROP, h - CROP))
    bg = bg.resize((BG_W, round(BG_W * bg.size[1] / bg.size[0])), Image.LANCZOS)
    bg.save(os.path.join(out, "bg.webp"), quality=82, method=6)
    top = bg.crop((0, 0, bg.size[0], 6)).resize((1, 1), Image.BOX).getpixel((0, 0))
    # 친구들: 칸마다 아래 가운데에 맞춰 넣는다
    files = sorted(f for f in os.listdir(os.path.join(src, "items")) if f.endswith(".png"))
    assert len(files) == 50, (tid, len(files))
    sheet = Image.new("RGBA", (CELL * COLS, CELL * (len(files) // COLS)), (0, 0, 0, 0))
    names, boxes = [], []
    for i, f in enumerate(files):
        names.append(re.sub(r"^\d+-", "", f[:-4]).replace("-", " "))
        im = Image.open(os.path.join(src, "items", f)).convert("RGBA")
        im = im.crop(im.getbbox())
        s = (CELL - 6) / max(im.size)
        im = im.resize((max(1, round(im.size[0] * s)), max(1, round(im.size[1] * s))), Image.LANCZOS)
        x, y = (i % COLS) * CELL, (i // COLS) * CELL
        sheet.alpha_composite(im, (x + (CELL - im.size[0]) // 2, y + CELL - 3 - im.size[1]))
        boxes.append([im.size[0], im.size[1]])
    sheet.save(os.path.join(out, "items.webp"), quality=84, method=6)
    meta.append({"id": tid, "title": title, "noun": noun, "unit": unit, "names": names, "sizes": boxes,
                 "ratio": round(bg.size[1] / bg.size[0], 4), "top": "#%02x%02x%02x" % top})
json.dump({"cell": CELL, "cols": COLS, "themes": meta}, open(os.path.join(OUT, "themes.json"), "w", encoding="utf-8"), ensure_ascii=False)
for t in meta:
    d = os.path.join(OUT, t["id"])
    print(t["id"], t["ratio"], t["top"], {f: os.path.getsize(os.path.join(d, f)) // 1024 for f in os.listdir(d)})
