"""Private development interface for the existing CAD and workbook readers."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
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
PARSERS = {
    ".step": ("cad.py", "--include-solids", "--include-assembly", "--include-preview"),
    ".stp": ("cad.py", "--include-solids", "--include-assembly", "--include-preview"),
    ".xlsx": ("workbook.py",),
}
SLOT = BoundedSemaphore(1)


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
        if url.path != "/api/design":
            self.error(404, "خط الاستخراج ده غير متاح.")
            return
        name = parse_qs(url.query).get("filename", [""])[0]
        name = Path(name.replace(chr(92), "/")).name
        suffix = Path(name).suffix.lower()
        if suffix not in PARSERS or len(name.encode()) > 240 or any(ord(c) < 32 for c in name):
            self.error(415, "اختار ملف STEP أو STP أو XLSX باسم صالح.")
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
            self.extract(name, suffix, size)
        finally:
            SLOT.release()

    def extract(self, name, suffix, size):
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
                run = subprocess.run(
                    [sys.executable, str(ROOT / script), str(upload), *args],
                    capture_output=True, check=True, timeout=90,
                )
                result = json.loads(run.stdout)
        except subprocess.TimeoutExpired:
            self.error(504, "القراءة أخدت وقت أطول من الحد المتاح.")
            return
        except (BadZipFile, subprocess.CalledProcessError, ValueError):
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
