"""Private development interface for the existing CAD and workbook readers."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from threading import BoundedSemaphore
from urllib.parse import parse_qs, urlsplit
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parent
MAX_UPLOAD = 32 * 1024 * 1024
MAX_UNPACKED = 128 * 1024 * 1024
MAX_REPORT = 8 * 1024 * 1024
PARSERS = {
    ".step": ("cad.py", "--include-solids", "--include-assembly", "--include-preview"),
    ".stp": ("cad.py", "--include-solids", "--include-assembly", "--include-preview"),
    ".igs": ("cad.py", "--include-solids", "--include-preview"),
    ".iges": ("cad.py", "--include-solids", "--include-preview"),
    ".xlsx": ("workbook.py",),
    ".csv": ("workbook.py",),
    ".dxf": ("dxf_reader.py", "--preview"),
    ".dwg": ("dwg_reader.py",),
}
SLOT = BoundedSemaphore(1)
PDF_SLOT = BoundedSemaphore(1)


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(30)

    def send_data(self, status, data, content_type="application/json", filename=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if filename:
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.end_headers()
        self.wfile.write(data)

    def error(self, status, message):
        self.send_data(status, json.dumps({"error": message}, ensure_ascii=False).encode())

    def do_GET(self):
        route = urlsplit(self.path).path
        files = {
            "/": ("gui.html", "text/html; charset=utf-8", None),
            "/cad-viewer.js": ("cad-viewer.js", "text/javascript; charset=utf-8", None),
            "/file-tree.js": ("file-tree.js", "text/javascript; charset=utf-8", None),
            "/review-tools.js": ("review-tools.js", "text/javascript; charset=utf-8", None),
            "/drawing-viewer.js": ("drawing-viewer.js", "text/javascript; charset=utf-8", None),
            "/trihal-source.step": ("sample/trihal.stp", "application/octet-stream", None),
            "/trihal-preview.json": ("trihal-preview.json", "application/json", None),
            "/trihal-cad-data.json": ("placements.json", "application/json", "trihal-cad-data.json"),
        }
        if route not in files:
            self.error(404, "المسار غير موجود.")
            return
        name, content_type, filename = files[route]
        try:
            data = (ROOT / name).read_bytes()
        except FileNotFoundError:
            self.error(404, "الملف غير متاح في بيئة العمل.")
            return
        self.send_data(200, data, content_type, filename)

    def do_POST(self):
        url = urlsplit(self.path)
        if url.path == "/api/report.pdf":
            self.download_report()
            return
        if url.path != "/api/design":
            self.error(404, "خط الاستخراج ده غير متاح.")
            return
        query = parse_qs(url.query)
        name = query.get("filename", [""])[0]
        name = Path(name.replace(chr(92), "/")).name
        suffix = Path(name).suffix.lower()
        if suffix not in PARSERS or len(name.encode()) > 240 or any(ord(c) < 32 for c in name):
            self.error(415, "اختار ملف STEP أو IGES أو XLSX أو CSV أو DXF أو DWG باسم صالح.")
            return
        if self.headers.get_content_type() != "application/octet-stream":
            self.error(415, "ارفع الملف من واجهة المشروع.")
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if size <= 0 or size > MAX_UPLOAD:
            self.error(413, "حجم الملف لازم يكون أكبر من صفر وأقل من أو يساوي ٣٢ ميجابايت.")
            return
        if not SLOT.acquire(blocking=False):
            self.error(503, "فيه ملف بيتقري حاليًا. جرّب تاني بعد ما القراءة تخلص.")
            return
        try:
            self.extract(name, suffix, size, query)
        finally:
            SLOT.release()

    def download_report(self):
        if self.headers.get_content_type() != "application/octet-stream":
            self.error(415, "حمّل التقرير من واجهة المشروع.")
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if not 0 < size <= MAX_REPORT:
            self.error(413, "حجم التقرير تجاوز الحد المتاح.")
            return
        if not PDF_SLOT.acquire(blocking=False):
            self.error(503, "فيه تقرير بيتجهّز. جرّب تاني بعد ما يخلص.")
            return
        try:
            markup = self.rfile.read(size)
            if len(markup) != size:
                self.error(400, "إرسال التقرير ما اكتملش.")
                return
            run = subprocess.run(
                [sys.executable, str(ROOT / "report_pdf.py")],
                input=markup, capture_output=True, check=True, timeout=60,
            )
            if not run.stdout.startswith(b"%PDF-"):
                raise ValueError("Renderer did not return PDF")
            self.send_data(200, run.stdout, "application/pdf", "transformer-review.pdf")
        except subprocess.TimeoutExpired:
            self.error(504, "تجهيز PDF أخد وقت أطول من الحد المتاح.")
        except (OSError, subprocess.CalledProcessError, ValueError):
            self.error(500, "تعذّر تجهيز PDF في بيئة التشغيل.")
        finally:
            PDF_SLOT.release()

    def extract(self, name, suffix, size, query):
        try:
            with tempfile.TemporaryDirectory(prefix="transformer-upload-") as directory:
                upload = Path(directory) / name
                data = self.rfile.read(size)
                if len(data) != size:
                    self.error(400, "رفع الملف ما اكتملش.")
                    return
                upload.write_bytes(data)
                if suffix == ".xlsx":
                    with ZipFile(upload) as archive:
                        if sum(item.file_size for item in archive.infolist()) > MAX_UNPACKED:
                            self.error(413, "حجم بيانات الشيت بعد فك الضغط أكبر من الحد المتاح.")
                            return
                script, *args = PARSERS[suffix]
                interpreter = sys.executable
                parser_env = None
                mode = query.get("mode", [""])[0]
                if suffix == ".xlsx" and mode == "bom-mapping":
                    args.append("--bom-mapping")
                elif suffix == ".xlsx" and mode == "bom-config":
                    config = query.get("config", [""])[0]
                    if len(config) > 2000:
                        raise ValueError("Invalid BOM mapping")
                    args.extend(("--bom-config", config))
                elif suffix == ".csv" or (suffix == ".xlsx" and mode == "bom"):
                    args.append("--bom-preview")
                elif suffix in {".step", ".stp", ".igs", ".iges"} and mode in {"clearance", "thickness"}:
                    references = query.get("faces", [""])[0].split(",")
                    if len(references) != 4 or not all(v.isascii() and v.isdecimal() and len(v) <= 8 for v in references):
                        raise ValueError("Invalid face references")
                    args = ["--" + mode, *references]
                elif suffix in {".step", ".stp"} and mode == "step-metadata":
                    script, args = "step_xde.py", []
                    interpreter = os.environ.get("CAD_XDE_PYTHON", interpreter)
                    if "CAD_XDE_PYTHONPATH" in os.environ:
                        parser_env = dict(os.environ, PYTHONPATH=os.environ["CAD_XDE_PYTHONPATH"])
                run = subprocess.run(
                    [interpreter, str(ROOT / script), str(upload), *args],
                    capture_output=True, check=True, timeout=90, env=parser_env,
                )
                result = json.loads(run.stdout)
        except subprocess.TimeoutExpired:
            self.error(504, "القراءة أخدت وقت أطول من الحد المتاح.")
            return
        except subprocess.CalledProcessError as error:
            messages = {
                "BOM_ERROR:headers_missing": "مفيش صف عناوين واضح في أول ٤٠ صف. محتاجين عمود زي Part No أو كود الجزء، ومعاه عمود بيانات زي الخامة أو الكمية.",
                "BOM_ERROR:duplicate_headers": "فيه أعمدة عناوينها بتشير لنفس الحقل. راجع العناوين عشان نعرف أنهي عمود نقرأ.",
                "BOM_ERROR:multiple_sheets": "لقينا أكتر من شيت BOM محتمل. ارفع نسخة فيها شيت BOM واحد ظاهر.",
                "BOM_ERROR:items_missing": "لقينا العناوين، لكن مفيش صف فيه كود قطعة، أو وصف مع بيانات زي الخامة أو الكمية. لو القيم معادلات، راجع القيم الأصلية في Excel.",
                "DWG_ERROR:missing_decoder": "قارئ LibreDWG مش متاح في بيئة التشغيل دي.",
                "DWG_ERROR:decode_failed": "LibreDWG ما قدرش يحوّل الرسم. راجع إصدار DWG أو جرّب تصدير DXF من المصدر.",
                "DWG_ERROR:decode_timeout": "قراءة ملف DWG أخدت وقت أطول من المتاح.",
                "DWG_ERROR:conversion_limit": "الرسم بعد التحويل أكبر من الحد المتاح.",
                "BOM_ERROR:row_limit": "جدول BOM أكبر من الحد المتاح للقراءة.",
                "BOM_ERROR:invalid_mapping": "راجع الشيت وصف العناوين وربط الأعمدة.",
                "CAD_ERROR:thickness_planes_required": "اختار وجهين مستويين، متوازيين والاتجاه بتاعهم متعاكس.",
                "CAD_ERROR:thickness_same_solid": "قياس السمك يحتاج وجهين من نفس الجسم.",
                "CAD_ERROR:thickness_no_witness": "البرنامج ما لقاش مسار قياس بين الوجهين تعدّي نقاط اختباره جوّه مادة الجسم.",
            }
            diagnostic = error.stderr.decode(errors="replace").strip()
            self.error(422, messages.get(diagnostic, "تعذّر قراءة الملف. اتأكد إن محتواه سليم ومطابق لنوعه."))
            return
        except (BadZipFile, ValueError):
            self.error(422, "تعذّر قراءة الملف. اتأكد إن محتواه سليم ومطابق لنوعه.")
            return
        except OSError:
            self.error(500, "حصل خطأ أثناء تشغيل القارئ.")
            return
        self.send_data(200, json.dumps(result, ensure_ascii=False).encode())


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--host", default="127.0.0.1")
    cli.add_argument("--port", type=int, default=3000)
    args = cli.parse_args()
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        print(f"Serving on {args.host}:{args.port}", flush=True)
        server.serve_forever()
