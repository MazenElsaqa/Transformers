function renderDrawingPreview(preview, drawing) {
  const panel = get("drawing-panel");
  const surface = get("drawing-canvas");
  const switcher = get("drawing-layout");
  const info = get("drawing-selection");
  const entities = preview?.entities ?? {};
  const layouts = preview?.layouts ?? [];
  let svg, view, base, highlighted = [], drag;

  panel.hidden = false;
  switcher.replaceChildren(...layouts.map(item => new Option(item.layout, item.layout)));
  function setView() {
    if (svg) svg.setAttribute("viewBox", view.join(" "));
  }

  function openLayout(name) {
    const sheet = layouts.find(item => item.layout === name);
    const input = sheet?.svg && new DOMParser().parseFromString(sheet.svg, "image/svg+xml").documentElement;
    highlighted = [];
    svg = null;
    surface.replaceChildren();
    info.textContent = sheet?.skipped_types?.length ? "عناصر العرض المتخطّاة: " + sheet.skipped_types.join("، ") : "";
    if (sheet?.status !== "available" || input?.localName !== "svg") {
      surface.textContent = "معاينة التخطيط ده غير متاحة. البيانات المقروءة ظاهرة في الجداول.";
      return;
    }
    // The drawing backend produces path outlines, rectangles and numeric style rules.
    // Keep only those generated shapes, with no hyperlinks, images or scripts.
    const ns = "http://www.w3.org/2000/svg";
    const attributes = new Set(["viewBox","d","class","data-handle","x","y","width","height",
      "stroke-linecap","stroke-linejoin","fill-rule","fill","fill-opacity"]);
    const tags = new Set(["svg","g","path","rect","defs","style"]);
    function safeCopy(node) {
      if (!tags.has(node.localName)) return null;
      const next = document.createElementNS(ns, node.localName);
      if (node.localName === "style") {
        const body = node.textContent;
        if (/^[a-zA-Z0-9#.,:;{}%()\s-]+$/.test(body) && !/url\s*\(|@/i.test(body)) next.textContent = body;
        return next;
      }
      for (const attr of node.attributes) if (attributes.has(attr.name)) next.setAttribute(attr.name, attr.value);
      for (const child of node.children) {
        const safe = safeCopy(child);
        if (safe) next.append(safe);
      }
      return next;
    }
    svg = safeCopy(input);
    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.setAttribute("aria-label", "الرسم " + name);
    svg.setAttribute("role", "img");
    base = svg.getAttribute("viewBox").split(/\s+/).map(Number);
    view = [...base];
    surface.append(svg);
  }

  function select(handle, name, scroll = false) {
    if (switcher.value !== name) {
      switcher.value = name;
      openLayout(name);
    }
    for (const path of highlighted) path.classList.remove("drawing-hot");
    highlighted = svg ? [...svg.querySelectorAll("[data-handle]")].filter(path => path.dataset.handle === handle) : [];
    for (const path of highlighted) path.classList.add("drawing-hot");
    const source = entities[handle];
    const fact = [...drawing.dimensions, ...drawing.annotations, ...drawing.circles].find(item => item.handle === handle);
    const message = [
      source?.type, name, source?.layer, "#" + handle,
      fact?.text, fact?.diameter != null ? "قطر " + numberFormat.format(fact.diameter) + " " + (fact.unit ?? "") : null,
      fact?.geometry_value != null ? "قياس " + fact.geometry_value + " " + (fact.geometry_unit ?? "") : null,
      highlighted.length ? null : "العنصر متسجل في البيانات والمعاينة مش متاحة له."
    ];
    info.textContent = message.filter(Boolean).join(" · ");
    if (scroll) panel.scrollIntoView({block:"nearest"});
  }

  function zoom(factor) {
    if (!svg) return;
    const nextWidth = Math.min(base[2] * 4, Math.max(base[2] / 24, view[2] * factor));
    const nextHeight = nextWidth * (base[3] / base[2]);
    view = [view[0] + (view[2] - nextWidth) / 2, view[1] + (view[3] - nextHeight) / 2, nextWidth, nextHeight];
    setView();
  }

  switcher.onchange = () => openLayout(switcher.value);
  const first = layouts.find(item => item.status === "available");
  if (first) switcher.value = first.layout;
  openLayout(switcher.value);
  get("drawing-in").onclick = () => zoom(0.8);
  get("drawing-out").onclick = () => zoom(1.25);
  get("drawing-fit").onclick = () => { if (svg) { view = [...base]; setView(); } };
  surface.onpointerdown = event => {
    if (!svg || event.button !== 0) return;
    drag = {x:event.clientX, y:event.clientY, id:event.pointerId, moved:false,
            handle:event.target.closest("[data-handle]")?.dataset.handle};
    surface.setPointerCapture(event.pointerId);
  };
  surface.onpointermove = event => {
    if (!drag || drag.id !== event.pointerId || !svg) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    view[0] -= dx / matrix.a;
    view[1] -= dy / matrix.d;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.moved = true;
    setView();
  };
  surface.onpointerup = event => {
    if (drag?.id !== event.pointerId) return;
    const {moved, handle} = drag;
    drag = null;
    if (!moved && handle) select(handle, switcher.value);
  };
  surface.onlostpointercapture = () => { drag = null; };
  return (item) => select(item.handle, item.layout, true);
}
