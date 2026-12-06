"""Inventory cells for later mapping. Formulas are preserved without execution."""
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import sys

from openpyxl import Workbook, load_workbook
from openpyxl.utils import get_column_letter


BOM_HEADERS = {
    "cad_tracking_id": ("Local body ID", "Family ID"),
    "part_code": ("Verified part no.", "Manufacturer part no.", "Part no", "Part number",
                  "Part code", "Item code", "Item number", "P/N", "كود الجزء", "رقم القطعة", "كود الصنف"),
    "material": ("Material", "الخامة", "المادة"),
    "material_grade": ("Material grade", "Grade", "درجة الخامة"),
    "quantity": ("Manufacturing qty", "Manufacturing quantity", "كمية التصنيع"),
    "quantity_unspecified": ("Qty", "Quantity", "QTY Required", "الكمية", "عدد"),
    "unit": ("Unit", "Unit QTY", "UOM", "Unit of measure", "الوحدة"),
    "cad_count": ("CAD body count", "CAD quantity"),
    "description": ("Geometric description", "Part description", "Item description", "Description", "الوصف"),
    "item_number": ("Item", "Line no", "Find no"),
    "reference_designators": ("Reference", "Reference Designator", "Reference Designators", "RefDes"),
    "manufacturer": ("Manufacturer", "Mfr"),
    "part_name": ("Component", "Part name (inferred)", "Part / Assembly name"),
    "level": ("Level",),
    "assembly_name": ("Assembly",),
    "quantity_per_parent": ("Qty per parent",),
    "quantity_total": ("Total qty",),
    "quantity_status": ("Qty status",),
    "material_drawing": ("Material in team drawing parts list",),
    "material_cad": ("Material (CAD / source)",),
    "dimensions_note": ("Key dimensions (mm) from CAD", "Key dimensions (mm, X x Y x Z of the STEP axes)"),
    "revision": ("REV", "Revision"),
    "stock_number": ("Stock Number",),
    "bom_structure": ("BOM Structure",),
    "confidence": ("Confidence", "Confidence of name"),
    "name_basis": ("Name basis",),
    "evidence": ("Evidence (image file)", "Source file"),
    "notes": ("Evidence / notes", "Notes"),
    "candidate_component": ("Candidate component (unverified)",),
    "candidate_evidence": ("Evidence / rationale",),
}


def normalize_header(text):
    return " ".join(re.findall(r"[^\W_]+", text.casefold().replace("#", " number ")))


HEADER_KEYS = {normalize_header(alias): key for key, aliases in BOM_HEADERS.items() for alias in aliases}


class BomError(ValueError):
    pass


def find_bom_header(sheet):
    for number, row in enumerate(sheet.iter_rows(max_row=40, max_col=64), 1):
        columns = {}
        duplicates = set()
        for index, cell in enumerate(row):
            if isinstance(cell.value, str):
                key = HEADER_KEYS.get(normalize_header(cell.value))
                if key:
                    if key in columns:
                        duplicates.add(key)
                    columns[key] = (index, cell.value)
        identifiers = {"part_code", "cad_tracking_id", "description", "part_name", "reference_designators"}
        attributes = {"material", "material_grade", "quantity", "quantity_unspecified", "unit", "cad_count", "quantity_per_parent", "quantity_total"}
        if identifiers & columns.keys() and (attributes & columns.keys() or
                                              ("part_code" in columns and "description" in columns)):
            if duplicates:
                raise BomError("duplicate_headers")
            return number, columns
    return None


def extract_bom(path):
    data = path.read_bytes()
    if path.suffix.lower() == ".csv":
        book = Workbook()
        book.active.title = "CSV"
        for row_number, values in enumerate(csv.reader(io.StringIO(data.decode("utf-8-sig"))), 1):
            if row_number > 5039:
                raise BomError("row_limit")
            for index, value in enumerate(values[:64], 1):
                if value:
                    cell = book.active.cell(row_number, index, value)
                    cell.data_type = "s"
    else:
        book = load_workbook(io.BytesIO(data), read_only=True, keep_links=False)
    try:
        visible = [sheet for sheet in book.worksheets if sheet.sheet_state == "visible"]
        named = [sheet for sheet in visible if sheet.title in {"BOM", "CAD BOM", "Grouped BOM"}]
        matches = []
        for sheet in named or visible:
            if header := find_bom_header(sheet):
                matches.append((sheet, *header))
        if not matches:
            raise BomError("headers_missing")
        if len(matches) > 1:
            raise BomError("multiple_sheets")
        sheet, header_row, columns = matches[0]
        rows = enumerate(sheet.iter_rows(min_row=header_row + 1, max_row=5040, max_col=64), header_row + 1)
        tracking = "cad_tracking_id" if "cad_tracking_id" in columns else "part_code"
        scope = "bom_item"
        if tracking == "cad_tracking_id":
            scope = "geometry_family" if normalize_header(columns[tracking][1]) == "family id" else "cad_body"
        missing = {key: 0 for key in ("part_code", "material", "material_grade", "quantity", "unit")}
        items = []

        def read_field(row, number, key):
            if key not in columns:
                return None
            index, header = columns[key]
            cell = row[index]
            value = cell.value
            if value is None or (isinstance(value, str) and not value.strip()):
                return None
            if cell.data_type == "f":
                if key == "quantity_total":
                    return {"value": None, "raw": value, "source": {
                        "sheet": sheet.title, "cell": f"{get_column_letter(index + 1)}{number}",
                        "header": header,
                    }}
                return None
            raw = value
            if key in {"part_code", "manufacturer", "reference_designators"} and isinstance(value, str):
                if value.strip() in {"-", "—", "–"}:
                    return None
            if key == "part_code" and isinstance(value, int):
                fmt = cell.number_format or ""
                value = str(value).zfill(len(fmt)) if fmt and set(fmt) == {"0"} else str(value)
            return {"value": value, "raw": raw, "source": {
                "sheet": sheet.title, "cell": f"{get_column_letter(index + 1)}{number}",
                "header": header,
            }}

        for number, row in rows:
            if number == 5040 and any(cell.value is not None for cell in row):
                raise BomError("row_limit")
            identifier = read_field(row, number, tracking) or read_field(row, number, "part_code")
            facts = []
            row_missing = []
            for key in dict.fromkeys((*columns, *missing)):
                if key == "cad_tracking_id":
                    continue
                fact = read_field(row, number, key)
                if fact is not None:
                    facts.append(dict(fact, field=key, scope=scope, unit=None,
                                      status=("formula_uncomputed" if fact["value"] is None else
                                              "candidate" if key.startswith("candidate_") else
                                              "scope_unconfirmed" if key == "quantity_unspecified" else "provided")))
                elif key in missing:
                    row_missing.append(key)
            if identifier is None:
                description = next((fact for fact in facts if fact["field"] in {"description", "part_name"}), None)
                references = next((fact for fact in facts if fact["field"] == "reference_designators"), None)
                has_reference_quantity = references is not None and any(
                    fact["field"] in {"quantity", "quantity_unspecified", "quantity_per_parent", "quantity_total"}
                    and fact["value"] is not None for fact in facts
                )
                has_details = any(fact["field"] in {"material", "material_grade", "quantity",
                                                   "quantity_unspecified", "cad_count", "quantity_per_parent", "quantity_total", "quantity_status"} for fact in facts)
                if not has_reference_quantity and (description is None or not has_details or
                        normalize_header(str(description["value"])) in
                        {"total", "totals", "subtotal", "grand total", "الإجمالي", "المجموع", "اجمالي", "الإجمالي العام"}):
                    continue
            for key in row_missing:
                missing[key] += 1
            line = read_field(row, number, "item_number")
            last_column = max(max(index + 1 for index, _ in columns.values()),
                              max((i for i, cell in enumerate(row, 1) if cell.value is not None), default=0))
            items.append({"row": number, "scope": scope, "identifier": identifier,
                          "line_number": line, "facts": facts,
                          "source_values": [cell.value for cell in row[:last_column]]})
        if not items:
            raise BomError("items_missing")
        return {"source": path.name, "sha256": hashlib.sha256(data).hexdigest(),
                "bom": {"sheet": sheet.title, "header_row": header_row,
                        "headers": {get_column_letter(index + 1): label for index, label in columns.values()},
                        "items": items, "missing_counts": missing}}
    finally:
        book.close()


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
    reader = extract_bom if "--bom-preview" in sys.argv[2:] else extract
    try:
        print(json.dumps(reader(Path(sys.argv[1])), ensure_ascii=False, default=str))
    except BomError as error:
        print("BOM_ERROR:" + str(error), file=sys.stderr)
        sys.exit(2)
