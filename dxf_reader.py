"""Read native DXF dimensions with their drawing locators."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import sys

import ezdxf
from ezdxf.units import InsertUnits
from ezdxf.colors import aci2rgb

from drawing_preview import render_drawings


NOTE_FIELDS = {
    "material": re.compile(r"\b(?:material|steel\s+grade|grade)\b|الخامة|المادة", re.I),
    "thickness": re.compile(r"\b(?:thickness|thk)\b|السُمك|السمك|سُمك|سمك", re.I),
    "finish": re.compile(r"\b(?:paint|finish|coating|ral\s*\d{4})\b|الدهان|الطلاء", re.I),
}


def display_color(drawing, entity):
    layer = drawing.layers.get(entity.dxf.layer) if entity.dxf.layer in drawing.layers else None
    if entity.rgb is not None:
        rgb, source = entity.rgb, "entity_true_color"
    elif entity.dxf.color == 0:
        return {"source": "by_block_unresolved"}
    elif entity.dxf.color == 256 and layer is None:
        return {"source": "layer_unavailable"}
    elif entity.dxf.color == 256 and layer.rgb is not None:
        rgb, source = layer.rgb, "layer_true_color"
    else:
        source = "layer_aci" if entity.dxf.color == 256 else "entity_aci"
        aci = layer.color if entity.dxf.color == 256 else entity.dxf.color
        if not 1 <= aci <= 255:
            return {"source": source, "aci": aci}
        rgb = aci2rgb(aci)
    return {"source": source, "srgb": "#" + "".join(f"{component:02X}" for component in rgb)}


def extract_dimensions(path, *, preview=False):
    drawing = ezdxf.readfile(path)
    units = InsertUnits(drawing.units).name
    dimensions = []
    annotations = []
    circles = []
    entities = {}
    layer_counts = Counter()
    type_counts = Counter()
    block_counts = Counter()
    for layout in drawing.layouts:
        for entity in layout:
            dxf_type = entity.dxftype()
            layer_name = entity.dxf.get("layer", "0")
            layer_counts[layer_name] += 1
            type_counts[dxf_type] += 1
            if dxf_type == "INSERT":
                block_counts[entity.dxf.name] += 1
            if preview and entity.dxf.handle:
                entities[entity.dxf.handle] = {"layout": layout.name, "layer": layer_name, "type": dxf_type}
        for entity in layout.query("CIRCLE"):
            circles.append({"handle": entity.dxf.handle, "layout": layout.name, "layer": entity.dxf.layer,
                            "diameter": 2 * entity.dxf.radius, "unit": units if drawing.units else None,
                            "center": list(entity.dxf.center), "status": "geometric_circle_only"})
        for entity in layout.query("TEXT MTEXT"):
            text = entity.plain_text().strip()
            fields = [name for name, pattern in NOTE_FIELDS.items() if pattern.search(text)]
            if fields:
                annotations.append({"handle": entity.dxf.handle, "layout": layout.name,
                                    "layer": entity.dxf.layer, "text": text, "fields": fields,
                                    "display_color": display_color(drawing, entity),
                                    "status": "drawing_note_requires_component_link"})
        for entity in layout.query("DIMENSION"):
            if entity.is_dimensional_constraint:
                continue
            try:
                measured = entity.get_measurement()
                if not isinstance(measured, (int, float)):
                    measured = list(measured)
            except (TypeError, ValueError, NotImplementedError, AttributeError):
                measured = None
            style = entity.override()
            mode = ("tolerance" if style.get("dimtol", 0) else
                    "limits" if style.get("dimlim", 0) else None)
            dims = {
                "handle": entity.dxf.handle, "layout": layout.name,
                "layer": entity.dxf.layer, "type": entity.dimtype,
                "display_color": display_color(drawing, entity),
                "geometry_value": measured,
                "geometry_unit": "degrees" if entity.dimtype in (2, 5)
                                 else units if drawing.units else None,
                "text_override": entity.dxf.get("text", ""),
                "display_scale": style.get("dimlfac", 1),
                "tolerance_style": {"mode": mode, "upper": style.get("dimtp", 0),
                                    "lower": style.get("dimtm", 0)} if mode else None,
            }
            dimensions.append(dims)
    result = dict(source=path.name, sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                  dxf={"drawing_units": units, "dimensions": dimensions, "annotations": annotations,
                       "circles": circles, "entity_counts": dict(type_counts), "layer_counts": dict(layer_counts),
                       "block_occurrences": dict(block_counts),
                       "dxf_version": drawing.dxfversion, "codepage": drawing.header.get("$DWGCODEPAGE")})
    if preview:
        result["drawing_preview"] = {"layouts": render_drawings(drawing), "entities": entities}
    return result


if __name__ == "__main__":
    print(json.dumps(extract_dimensions(Path(sys.argv[1]), preview="--preview" in sys.argv[2:]), ensure_ascii=False))
