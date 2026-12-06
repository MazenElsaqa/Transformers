"""Run with the Python interpreter that can import FreeCAD and Part."""
import hashlib
import json
import math
from pathlib import Path
import sys

import FreeCAD
import Part


def measure(path):
    shape = Part.read(str(path.resolve()))
    if shape.isNull() or not shape.Solids:
        raise ValueError("No solid geometry imported")
    bounds = shape.optimalBoundingBox(False)
    spans = dict(X=bounds.XLength, Y=bounds.YLength, Z=bounds.ZLength)
    if not all(math.isfinite(value) and value > 0 for value in spans.values()):
        raise ValueError("Invalid bounding box")
    return dict(source=path.name, sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                reader="FreeCAD " + ".".join(FreeCAD.Version()[:3]),
                method="optimalBoundingBox(False)", solids=len(shape.Solids),
                axis_extent_mm=spans, operational_height_mm=None, material=None)


if __name__ == "__main__":
    print(json.dumps(measure(Path(sys.argv[1])), indent=2))
