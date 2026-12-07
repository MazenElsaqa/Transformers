let reviewSource;
let mappingDraft;

async function requestReview(file, mode, extra = {}) {
  const response = await fetch("/api/design?" + new URLSearchParams({filename:file.name, mode, ...extra}), {
    method:"POST", headers:{"Content-Type":"application/octet-stream"}, body:file
  });
  if (!response.headers.get("Content-Type")?.includes("application/json")) {
    throw new Error("تعذّر الحصول على رد القارئ.");
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function mappingKey(sheet, row) {
  return "bom-columns:" + JSON.stringify([sheet, row.columns.map(c => [c.index, c.header])]);
}

function renderMappingColumns() {
  const sheet = mappingDraft.sheets.find(s => s.name === get("mapping-sheet").value);
  const row = sheet?.rows.find(r => r.row === Number(get("mapping-row").value));
  if (!row) {
    get("mapping-columns").replaceChildren();
    get("apply-mapping").disabled = true;
    return;
  }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(mappingKey(sheet.name, row))); } catch {}
  get("mapping-columns").replaceChildren(...row.columns.map(column => {
    const label = document.createElement("label");
    label.textContent = column.header;
    const select = document.createElement("select");
    select.dataset.column = column.index;
    const hint = column.suggestion ? "تجاهل · اقتراح: " + column.suggestion : "تجاهل";
    select.replaceChildren(new Option(hint, ""), ...mappingDraft.fields.map(f => new Option(f, f)));
    const savedField = saved && Object.keys(saved).find(key => saved[key] === column.index);
    select.value = saved ? savedField ?? "" : column.exact ?? "";
    label.append(select);
    return label;
  }));
  get("apply-mapping").disabled = false;
}

function renderMappingRows() {
  const sheet = mappingDraft.sheets.find(s => s.name === get("mapping-sheet").value);
  get("mapping-row").replaceChildren(...sheet.rows.map(row => new Option(
    row.row + " · " + row.columns.slice(0, 4).map(c => c.header.slice(0, 40)).join(" / "), row.row
  )));
  if (sheet.suggested_row) get("mapping-row").value = sheet.suggested_row;
  renderMappingColumns();
}

function openWorkbookPreview(data) {
  const picker = get("sheet-picker");
  const sheets = data.bom ? [data.bom.sheet] : data.sheets.map(sheet => sheet.name);
  picker.replaceChildren(...sheets.map(sheet => new Option(sheet, sheet)));
  function nameOf(index) {
    let name = "";
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
      name = String.fromCharCode(65 + (n - 1) % 26) + name;
    }
    return name;
  }
  function showSheet() {
    const name = picker.value;
    let values;
    let columns;
    if (data.bom) {
      values = data.bom.items.map(item => [item.row, item.source_values ?? []]);
      const count = values.reduce((max, [, row]) => Math.max(max, row.length), 0);
      columns = Array.from({length:count}, (_, index) => nameOf(index));
      get("sheet-scope").textContent = "صفوف البنود المقروءة · الأرقام نفس أرقام صفوف المصدر.";
    } else {
      const sheet = data.sheets.find(sheet => sheet.name === name);
      const rows = new Map();
      const used = new Map();
      for (const cell of sheet.cells) {
        const match = cell.address.match(/^([A-Z]+)([0-9]+)$/);
        if (!match) continue;
        const [, letters, row] = match;
        if (!rows.has(Number(row))) rows.set(Number(row), new Map());
        rows.get(Number(row)).set(letters, cell.value);
        if (!used.has(letters)) used.set(letters, [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0));
      }
      columns = [...used].sort((a, b) => a[1] - b[1]).map(([letters]) => letters);
      values = [...rows].sort((a,b) => a[0]-b[0]).map(([row,cells]) => [row, columns.map(col => cells.get(col))]);
      get("sheet-scope").textContent = "الخلايا المسجّلة في الشيت · الصيغ بتظهر زي ما هي في الملف.";
    }
    function page(index) {
      const table = document.createElement("table");
      const head = table.createTHead().insertRow();
      for (const col of ["صف", ...columns]) {
        const th = document.createElement("th");
        th.scope = "col";
        th.textContent = data.bom?.headers?.[col] ? col + " · " + data.bom.headers[col] : col;
        head.append(th);
      }
      const body = table.createTBody();
      for (const [number, cells] of values.slice(index * 12, (index + 1) * 12)) {
        const row = body.insertRow();
        row.insertCell().textContent = number;
        for (let col = 0; col < columns.length; col++) row.insertCell().textContent = cells[col] ?? "";
      }
      get("sheet-grid").replaceChildren(table);
      renderPager("sheet-pages", index, values.length, 12, page);
    }
    page(0);
  }
  picker.onchange = showSheet;
  showSheet();
  get("workbook-dialog").showModal();
}

function initializeReviewTools() {
  get("preview-sheet").onclick = () => { if (result) openWorkbookPreview(result); };
  const map = get("map-bom");
  map.onclick = async () => {
    const file = selectedFile;
    if (!file || busy) return;
    map.disabled = true;
    try {
      const data = await requestReview(file, "bom-mapping");
      if (selectedFile !== file) return;
      mappingDraft = data.bom_mapping;
      mappingDraft.file = file;
      mappingDraft.sheets = mappingDraft.sheets.filter(sheet => sheet.rows.length);
      if (!mappingDraft.sheets.length) throw new Error("ملقيناش صف عناوين صالح في الملف.");
      get("mapping-sheet").replaceChildren(...mappingDraft.sheets.map(s => new Option(s.name, s.name)));
      const preferred = mappingDraft.sheets.find(s => s.suggested_row);
      if (preferred) get("mapping-sheet").value = preferred.name;
      renderMappingRows();
      get("bom-mapping-panel").hidden = false;
    } catch (error) {
      status(error.message, true);
    } finally {
      map.disabled = false;
    }
  };
  get("mapping-sheet").onchange = renderMappingRows;
  get("mapping-row").onchange = renderMappingColumns;
  get("close-mapping").onclick = () => { get("bom-mapping-panel").hidden = true; };
  get("apply-mapping").onclick = () => {
    if (busy || selectedFile !== mappingDraft?.file) return;
    const sheet = mappingDraft.sheets.find(s => s.name === get("mapping-sheet").value);
    const row = sheet.rows.find(r => r.row === Number(get("mapping-row").value));
    const columns = {};
    for (const select of get("mapping-columns").querySelectorAll("select")) {
      if (!select.value) continue;
      if (Object.hasOwn(columns, select.value)) {
        status("اختار عمود واحد لكل حقل.", true);
        return;
      }
      columns[select.value] = Number(select.dataset.column);
    }
    if (!Object.keys(columns).length) {
      status("اربط عمود واحد على الأقل قبل الاستخراج.", true);
      return;
    }
    try { localStorage.setItem(mappingKey(sheet.name, row), JSON.stringify(columns)); } catch {}
    const config = JSON.stringify({sheet:sheet.name, row:row.row, columns});
    rememberFile(selectedFile, "bom-config", {config});
    runFile(selectedFile, "bom-config", {config});
  };
}

async function cadSource(data, file, cached) {
  if (file) return file;
  if (cached) {
    const response = await fetch("/trihal-source.step");
    if (response.ok) return new File([await response.blob()], data.source);
  }
  throw new Error("ارفع ملف التصميم الأصلي عشان نقرأ القياس أو الخصائص.");
}

function configureStepProperties(data, cached) {
  const panel = get("step-properties");
  panel.hidden = !data.solid_geometry || !/\.(step|stp)$/i.test(data.source);
  if (panel.hidden) return;
  const message = get("step-properties-status");
  const list = get("step-properties-list");
  const button = get("read-step-properties");
  const file = reviewSource;
  message.textContent = "ألوان العرض بتتوثق من التصدير، ودرجة الخامة لازم تكون مذكورة في المصدر.";
  list.replaceChildren();
  button.onclick = async () => {
    if (busy) return;
    button.disabled = true;
    try {
      const reply = await requestReview(await cadSource(data, file, cached), "step-metadata");
      if (result !== data || reply.sha256 !== data.sha256) return;
      const recorded = reply.objects.filter(o => o.assigned_material || o.display_colors_srgb);
      data.step_metadata = reply;
      renderJson();
      renderQualityReport(data);
      list.replaceChildren(...recorded.map(entry => {
        const row = document.createElement("li");
        const properties = Object.values(entry.display_colors_srgb ?? {}).join(" / ");
        row.textContent = (entry.name || "عنصر STEP") + " · " + entry.xde_label +
          (entry.assigned_material?.name ? " · الخامة: " + entry.assigned_material.name : "") +
          (properties ? " · لون العرض: " + properties : "");
        return row;
      }));
      message.textContent = recorded.length
        ? "اتقرأت خصائص من " + recorded.length + " عنصر STEP. المعرّفات هنا خاصة بقراءة XDE."
        : "الاستيراد ما أظهرش تعيينات خامات أو ألوان على عناصر STEP.";
    } catch (error) {
      if (result === data) message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}

function configureClearance(data, cached) {
  const a = get("clearance-a"), b = get("clearance-b");
  for (const select of [a,b]) select.replaceChildren(...data.solid_geometry.map(s => new Option("الجسم " + s.solid_index, s.solid_index)));
  const sha = data.sha256;
  const file = reviewSource;
  b.selectedIndex = Math.min(1, b.options.length - 1);
  for (const [select, input] of [[a, get("clearance-face-a")], [b, get("clearance-face-b")]]) {
    const updateLimit = () => {
      const selected = data.solid_geometry.find(s => s.solid_index === Number(select.value));
      input.value = "1";
      input.max = selected?.face_count ?? "";
    };
    input.step = "1";
    select.onchange = updateLimit;
    updateLimit();
  }
  get("face-measure-mode").value = "clearance";
  get("clearance-value").textContent = "";
  const run = get("run-clearance");
  run.onclick = async () => {
    if (busy) return;
    const inputs = [get("clearance-face-a"), get("clearance-face-b")];
    if (inputs.some(input => !input.reportValidity() || !input.value)) return;
    const method = get("face-measure-mode").value;
    if (method === "thickness" && a.value !== b.value) {
      get("clearance-value").textContent = "اختار وجهين من نفس الجسم عشان تقيس السُمك.";
      return;
    }
    const faces = [a.value, inputs[0].value, b.value, inputs[1].value].join(",");
    run.disabled = true;
    get("clearance-value").textContent = "بنحسب القياس…";
    try {
      const source = await cadSource(data, file, cached);
      const reply = await requestReview(source, method, {faces});
      if (result !== data || reply.sha256 !== sha) return;
      const measurement = reply[method];
      result[method] = measurement;
      renderJson();
      activeViewer?.setWitness(measurement.points_mm);
      get("clearance-value").textContent = numberFormat.format(measurement.distance_mm) +
        (method === "thickness" ? " مم · سُمك مرشح بين وجهين متقابلين" : " مم · أقصر مسافة هندسية بين السطحين المختارين");
    } catch (error) {
      if (result === data) get("clearance-value").textContent = error.message;
    } finally {
      run.disabled = false;
    }
  };
}

function renderDxf(drawing, preview) {
  const showSource = renderDrawingPreview(preview, drawing);
  get("drawing-title").textContent = "أبعاد وملاحظات " + (drawing.source_format ?? "DXF");
  function sourceLink(item, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "source-link";
    button.textContent = label;
    button.onclick = () => showSource(item);
    return button;
  }
  const native = drawing.native_dwg;
  const info = [
    native ? "DWG " + native.version_signature + " · LibreDWG" : drawing.dxf_version,
    native?.inventory?.native_codepage != null ? "ترميز ترويسة DWG: " + native.inventory.native_codepage : "",
    drawing.codepage ? "Code page (DXF): " + drawing.codepage : "",
    Object.keys(drawing.layer_counts).length + " طبقة",
    drawing.circles.length + " دائرة هندسية",
    Object.entries(drawing.block_occurrences).map(([name, count]) => name + " × " + count).join("، "),
    native?.inventory?.status === "available" ? native.inventory.record_count + " سجل في قراءة DWG الأصلية" : ""
  ];
  get("drawing-inventory").textContent = info.filter(Boolean).join(" · ");
  get("drawing-circles").replaceChildren(...drawing.circles.map(circle => {
    const li = document.createElement("li");
    li.append(sourceLink(circle, "#" + circle.handle), " · قطر " + numberFormat.format(circle.diameter)
      + " " + (circle.unit ?? "وحدة غير محددة"));
    return li;
  }));
  const dimensions = drawing.dimensions;
  const annotations = drawing.annotations ?? [];
  const list = get("dxf-annotations");
  list.replaceChildren(...annotations.map(note => {
    const row = document.createElement("li");
    row.append(sourceLink(note, note.layout + " · " + note.layer + " · " + note.handle),
      " · " + note.text + (note.display_color?.srgb ? " · لون العرض " + note.display_color.srgb : ""));
    return row;
  }));
  if (!list.children.length) list.textContent = "مفيش ملاحظات مطابقة في النصوص المقروءة.";
  get("dxf-note").textContent = dimensions.length + " بُعد · وحدة الرسم: " + drawing.drawing_units;
  function show(page) {
    const size = 12;
    get("dxf-rows").replaceChildren(...dimensions.slice(page * size, (page + 1) * size).map(d => {
      const row = document.createElement("tr");
      const limits = d.tolerance_style;
      const values = [d.layout + " · " + d.layer + " · " + d.handle,
        d.geometry_value == null ? "غير متاح" : String(d.geometry_value) + " " + (d.geometry_unit ?? "وحدة غير محددة"),
        d.text_override || "حسب القياس",
        limits ? limits.mode + " · +" + limits.upper + " / −" + limits.lower : "—",
        d.display_color?.srgb ?? "غير محدد"];
      row.insertCell().append(sourceLink(d, values[0]));
      for (const value of values.slice(1)) {
        const cell = row.insertCell();
        cell.dir = "auto";
        cell.textContent = value;
      }
      return row;
    }));
    renderPager("dxf-pages", page, dimensions.length, size, show);
  }
  show(0);
}
