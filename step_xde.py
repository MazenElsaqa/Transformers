"""Compare STEP metadata using OCCT XDE in a separate Python environment."""
import hashlib
import json
from pathlib import Path
import sys

from OCP.IFSelect import IFSelect_RetDone
from OCP.Quantity import Quantity_Color, Quantity_TOC_sRGB
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TCollection import TCollection_AsciiString, TCollection_ExtendedString
from OCP.TDataStd import TDataStd_Name, TDataStd_TreeNode
from OCP.TDF import TDF_LabelSequence, TDF_Tool
from OCP.TDocStd import TDocStd_Document
from OCP.XCAFDoc import XCAFDoc, XCAFDoc_ColorCurv, XCAFDoc_ColorGen, XCAFDoc_ColorSurf, XCAFDoc_DocumentTool, XCAFDoc_Material


def shape_attributes(label, color_tool):
    entry = TCollection_AsciiString()
    TDF_Tool.Entry_s(label, entry)
    name = TDataStd_Name()
    result = {"xde_label": entry.ToCString(),
              "name": name.Get().ToExtString() if label.FindAttribute(TDataStd_Name.GetID_s(), name) else None}
    colors = {}
    for key, role in (("surface", XCAFDoc_ColorSurf), ("general", XCAFDoc_ColorGen), ("curve", XCAFDoc_ColorCurv)):
        color = Quantity_Color()
        if color_tool.GetColor_s(label, role, color):
            colors[key] = "#" + "".join(f"{round(channel * 255):02X}" for channel in color.Values(Quantity_TOC_sRGB))
    if colors:
        result["display_colors_srgb"] = colors
    material_guid = XCAFDoc.MaterialRefGUID_s()
    if label.IsAttribute(material_guid):
        assignment = TDataStd_TreeNode.Set_s(label, material_guid)
        if not assignment.HasFather():
            return result
        material_label = assignment.Father().Label()
        material = XCAFDoc_Material()
        if material_label.FindAttribute(XCAFDoc_Material.GetID_s(), material):
            name, description = material.GetName(), material.GetDescription()
            result["assigned_material"] = {"name": name.ToCString() if name else None,
                                           "description": description.ToCString() if description else None}
    return result


def inspect(path):
    document = TDocStd_Document(TCollection_ExtendedString("STEP metadata"))
    reader = STEPCAFControl_Reader()
    reader.SetNameMode(True)
    reader.SetMatMode(True)
    reader.SetColorMode(True)
    reader.SetGDTMode(True)
    if reader.ReadFile(str(path)) != IFSelect_RetDone or not reader.Transfer(document):
        raise ValueError("Could not import STEP into XDE")
    shape_tool = XCAFDoc_DocumentTool.ShapeTool_s(document.Main())
    materials = XCAFDoc_DocumentTool.MaterialTool_s(document.Main())
    colors = XCAFDoc_DocumentTool.ColorTool_s(document.Main())
    tolerances = XCAFDoc_DocumentTool.DimTolTool_s(document.Main())
    labels = TDF_LabelSequence()
    shape_tool.GetShapes(labels)
    objects = [shape_attributes(labels.Value(i), colors) for i in range(1, labels.Length() + 1)]
    counts = {}
    for key, getter in (("materials", materials.GetMaterialLabels),
                        ("dimensions", tolerances.GetDimensionLabels),
                        ("geometric_tolerances", tolerances.GetGeomToleranceLabels)):
        sequence = TDF_LabelSequence()
        getter(sequence)
        counts[key] = sequence.Length()
    return dict(source=path.name, sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                shape_definitions=labels.Length(), names=[item["name"] for item in objects if item["name"]],
                objects=objects, **counts)


if __name__ == "__main__":
    print(json.dumps(inspect(Path(sys.argv[1])), ensure_ascii=False, indent=2))
