"""Decode native DWG with GNU LibreDWG and reuse drawing extraction."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from dxf_reader import extract_dimensions


def decode(path):
    decoder = shutil.which("dwgread")
    if not decoder:
        raise ValueError("missing_decoder")
    with tempfile.TemporaryDirectory(prefix="dwg-local-") as work:
        dxf = Path(work) / "converted.dxf"
        native = Path(work) / "native.json"
        converts = subprocess.run([decoder, "-O", "DXF", "-o", str(dxf), str(path.resolve())],
                                  capture_output=True, timeout=42)
        if converts.returncode or not dxf.is_file() or not dxf.stat().st_size:
            raise ValueError("decode_failed")
        if dxf.stat().st_size > 96 * 1024 * 1024:
            raise ValueError("conversion_limit")
        result = extract_dimensions(dxf, preview=True)
        inventory = {"status": "unavailable"}
        try:
            reads = subprocess.run([decoder, "-O", "JSON", "-o", str(native), str(path.resolve())],
                                   capture_output=True, timeout=20)
            if not reads.returncode and native.is_file() and native.stat().st_size <= 64 * 1024 * 1024:
                data = json.loads(native.read_bytes())
                counts = Counter(obj.get("entity") or obj.get("object") or "unknown"
                                 for obj in data.get("OBJECTS", []) if isinstance(obj, dict))
                header = data.get("FILEHEADER", {})
                inventory = {"status": "available", "object_types": dict(counts),
                             "record_count": sum(counts.values()),
                             "native_codepage": header.get("codepage"),
                             "native_insertion_units": data.get("HEADER", {}).get("INSUNITS")}
        except (subprocess.TimeoutExpired, ValueError, OSError):
            pass
    source = path.read_bytes()
    result.update(source=path.name, sha256=hashlib.sha256(source).hexdigest())
    result["dxf"]["source_format"] = "DWG"
    result["dxf"]["native_dwg"] = {
        "version_signature": source[:6].decode("ascii", errors="replace"),
        "decoder": "GNU LibreDWG", "representation": "decoded DXF",
        "inventory": inventory,
    }
    return result


if __name__ == "__main__":
    try:
        print(json.dumps(decode(Path(sys.argv[1])), ensure_ascii=False))
    except subprocess.TimeoutExpired:
        raise SystemExit("DWG_ERROR:decode_timeout")
    except ValueError as error:
        raise SystemExit(f"DWG_ERROR:{error}")
