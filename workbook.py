"""Inventory cells for later mapping. Formulas are preserved without execution."""
import hashlib
import io
import json
from pathlib import Path
import sys

from openpyxl import load_workbook


def extract(path):
    data = path.read_bytes()
    book = load_workbook(io.BytesIO(data), keep_links=False)
    sheets = []
    for sheet in book.worksheets:
        if sheet.max_row * sheet.max_column > 500000:
            raise ValueError("Worksheet exceeds prototype limit")
        cells = [dict(address=c.coordinate, value=c.value, type=c.data_type,
                      number_format=c.number_format)
                 for row in sheet for c in row if c.value is not None]
        sheets.append(dict(name=sheet.title, visibility=sheet.sheet_state,
                           merged_ranges=sorted(map(str, sheet.merged_cells.ranges)),
                           cells=cells))
    return dict(source=path.name, sha256=hashlib.sha256(data).hexdigest(),
                scope="cell inventory only; formulas unevaluated; visuals excluded",
                sheets=sheets)


if __name__ == "__main__":
    print(json.dumps(extract(Path(sys.argv[1])), ensure_ascii=False, default=str))
