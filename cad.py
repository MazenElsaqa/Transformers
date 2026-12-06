"""Run with the Python interpreter that can import FreeCAD and Part."""
import argparse
import hashlib
import json
import math
from pathlib import Path

import FreeCAD
import Part


def measure(path, *, include_solids=False, include_assembly=False, include_preview=False):
    shape = Part.read(str(path.resolve()))
    if shape.isNull():
        raise ValueError("No solid geometry imported")
    solids = shape.Solids
    if not solids:
        raise ValueError("No solid geometry imported")
    bounds = shape.optimalBoundingBox(False)
    spans = dict(X=bounds.XLength, Y=bounds.YLength, Z=bounds.ZLength)
    if not all(math.isfinite(value) and value > 0 for value in spans.values()):
        raise ValueError("Invalid bounding box")
    result = dict(source=path.name, sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                  reader="FreeCAD " + ".".join(FreeCAD.Version()[:3]),
                  method="optimalBoundingBox(False)", solids=len(solids),
                  axis_extent_mm=spans, operational_height_mm=None, material=None)
    if include_solids:
        result["solid_geometry"] = [
            describe_solid(index, solid) for index, solid in enumerate(solids, start=1)
        ]
        result["comparison_facts"] = [
            dict(field="axis_extent_" + axis.lower(), value=value, unit="mm",
                 scope="model", source={"axis": axis, "method": result["method"]}, status="measured")
            for axis, value in spans.items()
        ]
    if include_assembly:
        result["assembly"] = read_assembly(path)
    if include_preview:
        result["preview"] = tessellate_solids(solids)
    return result


def tessellate_solids(solids):
    """Generate display meshes using the same indices as solid_geometry."""
    import MeshPart

    deflection_mm = 2.0
    meshes = []
    triangle_count = 0
    for solid_index, solid in enumerate(solids, start=1):
        mesh = MeshPart.meshFromShape(Shape=solid, LinearDeflection=deflection_mm,
                                      AngularDeflection=0.55, Relative=False)
        vertices, triangles = mesh.Topology
        if not triangles:
            return {"status": "unavailable"}
        triangle_count += len(triangles)
        if triangle_count > 300_000:
            return {"status": "too_complex"}
        meshes.append({
            "solid_index": solid_index,
            "vertices_mm": [[round(v.x, 4), round(v.y, 4), round(v.z, 4)] for v in vertices],
            "triangles": triangles,
        })
    return {"status": "available", "deflection_mm": deflection_mm, "meshes": meshes}


def describe_solid(index, solid):
    bounds = solid.optimalBoundingBox(False)
    axes = {
        "X": (bounds.XMin, bounds.XMax),
        "Y": (bounds.YMin, bounds.YMax),
        "Z": (bounds.ZMin, bounds.ZMax),
    }
    for axis, (lower, upper) in axes.items():
        if not all(math.isfinite(value) for value in (lower, upper, upper - lower)) or upper <= lower:
            raise ValueError(f"Invalid {axis} bounds for solid {index}")
    volume = solid.Volume
    area = solid.Area
    if not all(math.isfinite(value) and value > 0 for value in (volume, area)):
        raise ValueError(f"Invalid volume or surface area for solid {index}")

    # FreeCAD calls this CenterOfMass. Here the solid has no material density,
    # so the result is the geometric volume centroid in model coordinates.
    center = solid.CenterOfMass
    centroid = dict(X=center.x, Y=center.y, Z=center.z)
    if not all(math.isfinite(value) for value in centroid.values()):
        raise ValueError(f"Invalid volume centroid for solid {index}")
    return {
        # The index is local to this import, not a STEP assembly or part ID.
        "solid_index": index,
        "model_axis_bounds_mm": {
            axis: {"min": lower, "max": upper, "extent": upper - lower}
            for axis, (lower, upper) in axes.items()
        },
        "volume_mm3": volume,
        "surface_area_mm2": area,
        "comparison_facts": solid_comparison_facts(index, solid, axes),
        "model_volume_centroid_mm": centroid,
    }


def solid_comparison_facts(index, solid, axes):
    facts = [
        dict(field="axis_extent_" + axis.lower(), value=upper - lower, unit="mm",
             scope="solid", source={"solid_index": index, "axis": axis}, status="measured")
        for axis, (lower, upper) in axes.items()
    ]
    # An inward-facing cylindrical surface is evidence for a candidate feature.
    # It can belong to a bore, recess or curved wall; its function is unresolved.
    best = None
    for face_index, face in enumerate(solid.Faces, 1):
        cylinder = face.Surface
        if not isinstance(cylinder, Part.Cylinder):
            continue
        point = face.valueAt(face.ParameterRange[0], face.ParameterRange[2])
        offset = point - cylinder.Center
        axis = cylinder.Axis
        radial = offset - axis * offset.dot(axis)
        if face.normalAt(face.ParameterRange[0], face.ParameterRange[2]).dot(radial) >= 0:
            continue
        if best is None or cylinder.Radius > best[0]:
            best = (cylinder.Radius, face_index)
    if best is not None:
        radius, face_index = best
        facts.append(dict(field="internal_cylindrical_surface_diameter", value=2 * radius,
                          unit="mm", scope="solid",
                          source={"solid_index": index, "face_index": face_index},
                          status="candidate_function_unverified"))
    return facts


def read_material(obj, default_material_uuid):
    """Return material properties exposed by the import, excluding FreeCAD defaults."""
    material = getattr(obj, "ShapeMaterial", None)
    if material is not None and material.UUID and material.UUID != default_material_uuid:
        return {
            "status": "exposed_by_import",
            "source_property": "ShapeMaterial",
            "name": material.Name or None,
            "material_uuid": material.UUID,
            "physical_properties": dict(material.PhysicalProperties),
        }

    assignment = getattr(obj, "Material", None)
    if assignment is not None:
        return {
            "status": "assignment_reference",
            "source_property": "Material",
            "object_id": assignment.Name,
            "imported_label": assignment.Label,
        }
    return {"status": "not_exposed"}


def read_model_placement(obj):
    """Transform from the object's imported frame to the document frame."""
    if "Placement" not in obj.PropertiesList:
        return None
    placement = obj.getGlobalPlacement()
    origin = placement.Base
    qx, qy, qz, qw = placement.Rotation.Q
    return {
        "origin_mm": dict(X=origin.x, Y=origin.y, Z=origin.z),
        "rotation_quaternion": dict(x=qx, y=qy, z=qz, w=qw),
    }


def read_assembly(path):
    """Record the FreeCAD import hierarchy and document-local labels."""
    import Import

    document = FreeCAD.newDocument()
    try:
        # FreeCAD assigns a library material to a new shape even without source data.
        probe = document.addObject("Part::Feature", "MaterialDefaultsProbe")
        default_material_uuid = probe.ShapeMaterial.UUID
        document.removeObject(probe.Name)
        Import.insert(str(path.resolve()), document.Name)
        objects = {
            obj.Name: obj for obj in document.Objects
            if obj.TypeId not in {"App::Origin", "App::Line", "App::Plane"}
            and (hasattr(obj, "Shape") or hasattr(obj, "Group") or obj.TypeId == "App::Link")
        }
        if not objects:
            raise ValueError("No assembly objects imported")
        nodes = []
        children = set()
        for obj in objects.values():
            members = [member.Name for member in getattr(obj, "Group", ())
                       if member.Name in objects]
            children.update(members)
            linked = getattr(obj, "LinkedObject", None)
            nodes.append({
                "object_id": obj.Name,
                "imported_label": obj.Label,
                "freecad_type": obj.TypeId,
                "children": members,
                "linked_object_id": getattr(linked, "Name", None),
                "material": read_material(obj, default_material_uuid),
                "model_placement": read_model_placement(obj),
            })
        return {
            "method": "FreeCAD Import.insert",
            "root_object_ids": [object_id for object_id in objects if object_id not in children],
            "objects": nodes,
        }
    finally:
        FreeCAD.closeDocument(document.Name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Measure solid geometry in CAD model axes.")
    parser.add_argument("path", type=Path)
    parser.add_argument("--include-solids", action="store_true",
                        help="Include bounds, volume, surface area, and centroid for each solid.")
    parser.add_argument("--include-assembly", action="store_true",
                        help="Include the imported hierarchy, labels, and model placements.")
    parser.add_argument("--include-preview", action="store_true",
                        help="Include display meshes for the imported solids.")
    args = parser.parse_args()
    result = measure(args.path, include_solids=args.include_solids,
                     include_assembly=args.include_assembly, include_preview=args.include_preview)
    print(json.dumps(result, indent=2))
