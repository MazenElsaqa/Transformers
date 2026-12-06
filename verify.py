"""Offline presence-check prototype. Input roles and identity are pinned for PE1701."""
import base64
import hashlib
import html
import io
import json
from pathlib import Path
import re
import subprocess
import tempfile

import fitz
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent


def png(image):
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    return buf.getvalue()


def ocr(image, mode):
    result = subprocess.run(["tesseract", "stdin", "stdout", "-l", "eng", "--psm", str(mode)],
                            input=png(image), capture_output=True, check=True, timeout=45)
    return result.stdout.decode().strip()


def read_request(data):
    with fitz.open(stream=data, filetype="pdf") as doc:
        page = doc[0]
        body = page.get_text().strip()
        method = "native"
        if not body:
            body = ocr(Image.open(io.BytesIO(page.get_pixmap(dpi=200).tobytes("png"))), 3)
            method = "OCR"
    pattern = r"\bOur transformers will be equipped with oil level gauges?\b[^.]*\."
    sentences = re.findall(pattern, " ".join(body.split()), re.I)
    return dict(source="response.pdf", original_page=16, question=41,
                method=method, sentences=sentences)


def separators(dark, axis):
    points = np.flatnonzero(dark.mean(axis=axis) > .72)
    if not len(points):
        return []
    groups = np.split(points, np.flatnonzero(np.diff(points) > 3) + 1)
    return [int(group.mean()) for group in groups]


def read_table(image):
    gray = image.convert("L")
    dark = np.asarray(gray) < 190
    x, y = separators(dark, 0), separators(dark, 1)
    if len(x) != 5 or len(y) != 30:
        raise ValueError("Incomplete grid for Shepaug BOM")
    matches = []
    for row, (top, bottom) in enumerate(zip(y[1:], y[2:]), 1):
        def cell(column):
            tile = gray.crop((x[column]+4, top+4, x[column+1]-4, bottom-3))
            return ocr(tile.resize((tile.width*3, tile.height*3)), 7)
        description = cell(1)
        if re.match(r"^OIL\s+LEVEL\s+GAUGE\b", description, re.I):
            matches.append(dict(source="bom.png", drawing="3545-A001", original_page=31,
                                method="grid OCR", row=row, item=cell(0), qty=cell(3),
                                raw_ocr=description, bbox_px=[x[0],top,x[-1],bottom]))
    return matches


def assess(sentences, rows):
    if len(sentences) != 1 or len(rows) != 1:
        return "inconclusive"
    for key in ("item", "qty"):
        if not re.fullmatch(r"[1-9][0-9]*", rows[0][key]):
            return "inconclusive"
    return "presence_supported"


def render(report, image):
    esc = html.escape
    quotes = "".join('<blockquote dir="ltr">'+esc(s)+'</blockquote>'
                     for s in report["requirement"]["sentences"])
    evidence = ""
    for row in report["evidence"]:
        crop = base64.b64encode(png(image.crop(row["bbox_px"]))).decode()
        evidence += f'<p>البند {esc(row["item"])} · الكمية {esc(row["qty"])}</p>'
        evidence += f'<img alt="صف قائمة المكونات" src="data:image/png;base64,{crop}">'
    label = ("القراءة الأولية تدعم وجود المقياس في التصميم"
             if report["candidate"] == "presence_supported" else "الدليل غير حاسم")
    return f'''<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>مراجعة مقياس الزيت</title>
<style>body{{font:18px/1.9 system-ui;margin:5vh auto;max-width:800px;padding:18px;
color:#163449;background:#f2f6f7}}section{{background:white;padding:20px;margin:16px 0;
border-radius:12px}}h2{{font-size:20px;margin:0}}img{{width:100%}}
blockquote{{margin:12px 0}}strong,a{{color:#086666}}</style>
<main>Shepaug · PE1701<h1>مقياس مستوى الزيت</h1><strong>{label}</strong>
<section><h2>التزام صاحب المشروع</h2>{quotes or "تعذّر تحديد جملة واضحة"}
<a href="sample/response.pdf">سؤال ٤١ · الصفحة الأصلية ١٦</a></section>
<section><h2>قائمة مكونات المصنع</h2>{evidence or "تعذّر قراءة صف مطابق"}
<a href="sample/bom.png">الرسم 3545-A001 · الصفحة الأصلية ٣١</a></section>
بانتظار مراجعة المهندس. الفحص يقتصر على وجود المقياس في الرسم. أداء كشف التسرب يحتاج دليلًا مستقلًا.</main></html>'''


def run():
    hashes = {name:digest for digest,name in
              (line.split() for line in (ROOT/"samples.sha256").read_text().splitlines())}
    inputs = {}
    for name in ("sample/response.pdf", "sample/bom.png"):
        data = (ROOT/name).read_bytes()
        if hashlib.sha256(data).hexdigest() != hashes[name]:
            raise ValueError(f"Unrecognized document revision: {name}")
        inputs[name] = data
    request = read_request(inputs["sample/response.pdf"])
    image = Image.open(io.BytesIO(inputs["sample/bom.png"]))
    rows = read_table(image)
    report = dict(case="PE1701", rule="demo.oil_level_gauge.presence.v1",
                  approved_rule=False, requirement=request, evidence=rows,
                  sha256={k:hashes[k] for k in inputs},
                  candidate=assess(request["sentences"], rows),
                  status="Needs Review", engineer_approval=None)
    for name,body in [("report.json",json.dumps(report,indent=2)),
                      ("report.html",render(report,image))]:
        with tempfile.NamedTemporaryFile(dir=ROOT,delete=False) as tmp:
            tmp.write(body.encode())
        Path(tmp.name).replace(ROOT/name)
    print(report["candidate"])


if __name__ == "__main__":
    run()
