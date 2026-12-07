"""Render a local CAD drawing with source handles on graphical paths."""
from xml.etree import ElementTree as ET

from ezdxf.addons.drawing import Frontend, RenderContext, config, layout
from ezdxf.addons.drawing.svg import SVGBackend, SVGRenderBackend


class SourceSVGRenderer(SVGRenderBackend):
    def add_strokes(self, d, properties):
        super().add_strokes(d, properties)
        if d and properties.handle:
            self.entities[-1].set("data-handle", properties.handle)

    def add_filling(self, d, properties):
        super().add_filling(d, properties)
        if d and properties.handle:
            self.entities[-1].set("data-handle", properties.handle)


class SourceSVGBackend(SVGBackend):
    @staticmethod
    def make_backend(page, settings):
        return SourceSVGRenderer(page, settings)


class PreviewFrontend(Frontend):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.skipped = set()

    def skip_entity(self, entity, reason):
        self.skipped.add(entity.dxftype())


def render_drawings(drawing):
    previews = []
    remaining = 12 * 1024 * 1024
    for sheet in drawing.layouts:
        if not len(sheet):
            continue
        if remaining <= 0:
            previews.append({"layout": sheet.name, "status": "preview_limit"})
            continue
        backend = SourceSVGBackend()
        frontend = PreviewFrontend(RenderContext(drawing), backend, config.Configuration(
            background_policy=config.BackgroundPolicy.WHITE,
            proxy_graphic_policy=config.ProxyGraphicPolicy.IGNORE,
        ))
        try:
            frontend.draw_layout(sheet)
            root = backend.get_xml_root_element(layout.Page(240, 160, layout.Units.mm, margins=layout.Margins.all(8)))
            if not any(node.get("data-handle") for node in root.iter("path")):
                previews.append({"layout": sheet.name, "status": "nothing_drawable",
                                 "skipped_types": sorted(frontend.skipped)})
                continue
            svg = ET.tostring(root, encoding="unicode")
            remaining -= len(svg.encode("utf-8"))
            if remaining < 0:
                previews.append({"layout": sheet.name, "status": "preview_limit"})
                continue
        except (ValueError, ArithmeticError, LookupError, TypeError, NotImplementedError):
            previews.append({"layout": sheet.name, "status": "render_failed"})
            continue
        previews.append({"layout": sheet.name, "status": "available", "svg": svg,
                         "skipped_types": sorted(frontend.skipped)})
    return previews
