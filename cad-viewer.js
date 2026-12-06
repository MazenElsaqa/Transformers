class CadViewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2", {antialias: true});
    if (!this.gl) throw new Error("المتصفح مش قادر يشغّل المعاينة الثلاثية الأبعاد.");
    const gl = this.gl;
    const vertex = this.shader(gl.VERTEX_SHADER, `#version 300 es
      in vec3 point;
      uniform vec3 center;
      uniform vec2 angle;
      uniform vec2 scale;
      uniform float radius;
      out vec3 position;
      void main() {
        vec3 p = (point - center) / radius;
        float a = angle.x, b = angle.y;
        vec3 t = vec3(cos(a)*p.x - sin(a)*p.z, p.y, sin(a)*p.x + cos(a)*p.z);
        position = vec3(t.x, cos(b)*t.y - sin(b)*t.z, sin(b)*t.y + cos(b)*t.z);
        gl_Position = vec4(position.xy * scale, -position.z * 0.45, 1.0);
      }`);
    const fragment = this.shader(gl.FRAGMENT_SHADER, `#version 300 es
      precision mediump float;
      in vec3 position;
      uniform vec3 tint;
      out vec4 color;
      void main() {
        vec3 normal = normalize(cross(dFdx(position), dFdy(position)));
        float light = 0.58 + 0.42 * abs(dot(normal, normalize(vec3(-0.45, 0.7, 1.0))));
        color = vec4(tint * light, 1.0);
      }`);
    this.program = gl.createProgram();
    gl.attachShader(this.program, vertex);
    gl.attachShader(this.program, fragment);
    gl.linkProgram(this.program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error("تعذّر تجهيز المعاينة.");
    this.uniforms = Object.fromEntries(["center", "angle", "scale", "radius", "tint"].map(name => [name, gl.getUniformLocation(this.program, name)]));
    this.point = gl.getAttribLocation(this.program, "point");
    this.buffer = gl.createBuffer();
    this.parts = new Map();
    this.reset();
    new ResizeObserver(() => this.draw()).observe(canvas);
    canvas.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
      if (!canvas.hasPointerCapture(event.pointerId)) return;
      this.orbit(event.movementX * 0.012, event.movementY * 0.012);
    });
    canvas.addEventListener("keydown", event => {
      const direction = {ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1]}[event.key];
      if (!direction) return;
      event.preventDefault();
      this.orbit(direction[0] * 0.16, direction[1] * 0.16);
    });
  }

  shader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("تعذّر تجهيز المعاينة.");
    return shader;
  }

  setMeshes(meshes) {
    const values = new Float32Array(meshes.reduce((size, mesh) => size + mesh.triangles.length * 9, 0));
    const minima = [Infinity, Infinity, Infinity];
    const maxima = [-Infinity, -Infinity, -Infinity];
    let offset = 0;
    this.parts.clear();
    for (const mesh of meshes) {
      const first = offset / 3;
      for (const face of mesh.triangles) {
        for (const index of face) {
          const vertex = mesh.vertices_mm[index];
          values.set(vertex, offset);
          offset += 3;
          vertex.forEach((value, axis) => {
            minima[axis] = Math.min(minima[axis], value);
            maxima[axis] = Math.max(maxima[axis], value);
          });
        }
      }
      this.parts.set(mesh.solid_index, [first, offset / 3 - first]);
    }
    this.count = offset / 3;
    this.center = minima.map((value, axis) => (value + maxima[axis]) / 2);
    this.radius = Math.hypot(...maxima.map((value, axis) => (value - minima[axis]) / 2)) || 1;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, values, this.gl.STATIC_DRAW);
    this.highlight = null;
    this.reset();
  }

  reset() {
    this.yaw = -0.65;
    this.pitch = 0.28;
    this.zoom = 1;
    this.draw();
  }

  orbit(yaw, pitch) {
    this.yaw += yaw;
    this.pitch = Math.max(-Math.PI, Math.min(Math.PI, this.pitch + pitch));
    this.draw();
  }

  zoomBy(factor) {
    this.zoom = Math.min(5, Math.max(0.6, this.zoom * factor));
    this.draw();
  }

  select(index) {
    this.highlight = index;
    this.draw();
  }

  draw() {
    const {gl, canvas, uniforms} = this;
    if (!this.count || !canvas.clientWidth || !canvas.clientHeight) return;
    const pixelRatio = Math.min(2, window.devicePixelRatio);
    const width = Math.round(canvas.clientWidth * pixelRatio);
    const height = Math.round(canvas.clientHeight * pixelRatio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const aspect = canvas.width / canvas.height;
    const scale = this.zoom * 0.91;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.145, 0.145, 0.145, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(this.point);
    gl.vertexAttribPointer(this.point, 3, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(uniforms.center, this.center);
    gl.uniform2f(uniforms.angle, this.yaw, this.pitch);
    gl.uniform2f(uniforms.scale, scale / Math.max(1, aspect), scale * Math.min(1, aspect));
    gl.uniform1f(uniforms.radius, this.radius);
    gl.uniform3f(uniforms.tint, 0.67, 0.67, 0.67);
    gl.drawArrays(gl.TRIANGLES, 0, this.count);
    if (this.parts.has(this.highlight)) {
      // Show the selected solid through any covers, while retaining its own depth.
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(uniforms.tint, 1.0, 0.23, 0.27);
      gl.drawArrays(gl.TRIANGLES, ...this.parts.get(this.highlight));
    }
  }
}

let viewer;
let activeViewer;
let selectedSolid;
let revealSolidRow;
const numberFormat = new Intl.NumberFormat("en", {maximumFractionDigits: 2});

function showSolid(index) {
  activeViewer?.select(index);
  get("preview-highlight").textContent = index ? "الجسم " + index : "الموديل كامل";
}

function renderSolidDetails(solid) {
  const panel = get("solid-details");
  const heading = document.createElement("strong");
  heading.textContent = "الجسم " + solid.solid_index;
  const list = document.createElement("dl");
  const properties = [
    ["الامتدادات على محاور الموديل (مم)", Object.entries(solid.model_axis_bounds_mm)
      .map(([axis, bounds]) => axis + ": " + numberFormat.format(bounds.extent)).join(" · ")],
    ["الحجم", numberFormat.format(solid.volume_mm3) + " مم³"],
    ["مساحة السطح", numberFormat.format(solid.surface_area_mm2) + " مم²"],
    ["المركز الحجمي (مم)", Object.entries(solid.model_volume_centroid_mm).map(([axis, n]) => axis + ": " + numberFormat.format(n)).join(" · ")],
  ];
  const cylinder = solid.comparison_facts?.find(
    fact => fact.field === "internal_cylindrical_surface_diameter"
  );
  if (cylinder) {
    properties.push(["أكبر سطح أسطواني داخلي",
      numberFormat.format(cylinder.value) + " مم · السطح " + cylinder.source.face_index +
      " · الوظيفة محتاجة تأكيد"]);
  }
  for (const [label, value] of properties) {
    const key = document.createElement("dt");
    const entry = document.createElement("dd");
    key.textContent = label;
    entry.textContent = value;
    entry.dir = "auto";
    list.append(key, entry);
  }
  panel.replaceChildren(heading, list);
}

function solidLink(index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "body-link";
  button.textContent = index;
  button.setAttribute("aria-label", "اعرض الجسم " + index);
  button.onclick = () => {
    const target = get("solid-rows").querySelector('[data-solid-index="' + index + '"] button');
    revealSolidRow(index);
    target.click();
    target.focus({preventScroll: true});
    target.scrollIntoView({block: "nearest"});
  };
  return button;
}

function renderInsights(data) {
  const solids = data.solid_geometry;
  const axes = ["X", "Y", "Z"].map(axis => {
    const card = document.createElement("div");
    card.className = "insight-axis";
    const heading = document.createElement("strong");
    heading.textContent = axis;
    card.append(heading);
    for (const [key, label, compare] of [["min", "أقل حد", Math.min], ["max", "أكبر حد", Math.max]]) {
      const bounds = solids.map(solid => solid.model_axis_bounds_mm[axis][key]);
      const limit = bounds.reduce((a, b) => compare(a, b));
      const edge = document.createElement("div");
      edge.className = "edge";
      edge.textContent = label + " · " + numberFormat.format(limit) + " مم";
      const links = document.createElement("div");
      links.className = "body-links";
      bounds.forEach((value, i) => {
        if (Math.abs(value - limit) <= 0.00001) links.append(solidLink(solids[i].solid_index));
      });
      edge.append(links);
      card.append(edge);
    }
    return card;
  });
  get("insight-axes").replaceChildren(...axes);
  const notes = [];
  const biggest = solids.reduce((a, b) => a.volume_mm3 >= b.volume_mm3 ? a : b);
  const size = document.createElement("li");
  size.append("أكبر جسم بالحجم الهندسي · ", solidLink(biggest.solid_index),
    " · " + numberFormat.format(biggest.volume_mm3 / 1_000_000) + " لتر من هندسة الجسم.");
  notes.push(size);
  const nodes = data.assembly?.objects ?? [];
  if (nodes.length) {
    const material = document.createElement("li");
    const assigned = nodes.filter(node => ["exposed_by_import", "assignment_reference"].includes(node.material?.status)).length;
    material.textContent = "دليل الخامة · " + assigned + " من " + nodes.length + " عنصر عنده بيانات خامة أو مرجع تعيين مستورد.";
    notes.push(material);
  }
  if (data.operational_height_mm == null) {
    const height = document.createElement("li");
    height.textContent = "ارتفاع التشغيل · محتاج تأكيد اتجاه التركيب والأجزاء الداخلة في وضع التشغيل.";
    notes.push(height);
  }
  get("insight-notes").replaceChildren(...notes);
}

function renderComparisonDimensions(data) {
  const height = get("height-axis");
  const width = get("width-axis");
  for (const option of height.options) option.disabled = Boolean(option.value && option.value === width.value);
  for (const option of width.options) option.disabled = Boolean(option.value && option.value === height.value);
  const depth = height.value && width.value ? ["X", "Y", "Z"].find(axis => axis !== height.value && axis !== width.value) : "";
  const solid = data.solid_geometry.find(item => item.solid_index === selectedSolid);
  const dimensions = [["أقصى ارتفاع خارجي", height.value], ["أقصى عرض خارجي", width.value], ["أقصى عمق خارجي", depth]];
  get("comparison-values").replaceChildren(...dimensions.map(([label, axis]) => {
    const card = document.createElement("div");
    card.className = "insight-axis";
    const heading = document.createElement("strong");
    heading.textContent = label;
    const value = document.createElement("bdi");
    value.className = "compare-value";
    const source = document.createElement("span");
    source.className = "compare-axis";
    if (axis) {
      const measured = solid ? solid.model_axis_bounds_mm[axis].extent : data.axis_extent_mm[axis];
      value.textContent = numberFormat.format(measured) + " مم";
      source.textContent = "محور " + axis + " · " + (solid ? "الجسم " + solid.solid_index : "الموديل كله");
    } else {
      value.textContent = "الاتجاه غير محدد";
      source.textContent = label.includes("عمق") ? "بيتحدد بعد اختيار محورَي الارتفاع والعرض" : "اختار المحور من القائمة";
    }
    card.append(heading, value, source);
    if (axis) {
      const link = document.createElement("button");
      link.type = "button";
      link.className = "source-link";
      link.textContent = solid ? "اعرض الجسم في المعاينة" : "اعرض الأجسام اللي بتحدد البُعد";
      link.onclick = () => {
        if (solid) {
          revealSolidRow(solid.solid_index);
          showSolid(solid.solid_index);
          get("model-canvas").scrollIntoView({block:"nearest"});
          return;
        }
        get("design-insights").open = true;
        get("insight-axes").children[["X", "Y", "Z"].indexOf(axis)].scrollIntoView({block:"nearest"});
      };
      card.append(document.createElement("br"), link);
    }
    return card;
  }));
}

function renderCad(data, preview) {
  selectedSolid = null;
  const scope = get("comparison-scope");
  scope.replaceChildren(new Option("الموديل كله", ""), ...data.solid_geometry.map(
    solid => new Option("الجسم " + solid.solid_index, String(solid.solid_index))
  ));
  get("height-axis").value = "";
  get("width-axis").value = "";
  get("height-axis").onchange = get("width-axis").onchange = () => renderComparisonDimensions(data);
  scope.onchange = () => {
    if (scope.value) {
      revealSolidRow(Number(scope.value));
      get("solid-rows").querySelector('[data-solid-index="' + scope.value + '"] button').click();
      return;
    }
    const active = get("solid-rows").querySelector(".active");
    active?.classList.remove("active");
    active?.querySelector("button").setAttribute("aria-pressed", "false");
    selectedSolid = null;
    get("solid-details").textContent = "اختار جسم من الجدول عشان تعرض تفاصيله.";
    showSolid(null);
    renderComparisonDimensions(data);
  };
  get("solid-details").textContent = "اختار جسم من الجدول عشان تعرض تفاصيله.";
  get("preview-filename").textContent = data.source;
  const rows = get("solid-rows");
  rows.replaceChildren(...data.solid_geometry.map(solid => {
    const row = document.createElement("tr");
    row.dataset.solidIndex = solid.solid_index;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "الجسم " + solid.solid_index;
    button.setAttribute("aria-pressed", "false");
    row.insertCell().append(button);
    for (const axis of ["X", "Y", "Z"]) {
      row.insertCell().textContent = numberFormat.format(solid.model_axis_bounds_mm[axis].extent);
    }
    row.onpointerenter = () => showSolid(solid.solid_index);
    row.onpointerleave = () => showSolid(selectedSolid);
    button.onfocus = () => showSolid(solid.solid_index);
    button.onblur = () => showSolid(selectedSolid);
    row.onclick = () => {
      const previous = rows.querySelector(".active");
      previous?.classList.remove("active");
      previous?.querySelector("button").setAttribute("aria-pressed", "false");
      selectedSolid = solid.solid_index;
      scope.value = String(selectedSolid);
      row.classList.add("active");
      button.setAttribute("aria-pressed", "true");
      renderSolidDetails(solid);
      showSolid(selectedSolid);
      renderComparisonDimensions(data);
    };
    return row;
  }));
  const search = get("solid-search");
  search.value = "";
  const matchedRows = () => {
    const query = search.value.trim().replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit));
    return [...rows.rows].filter(row => row.dataset.solidIndex.includes(query));
  };
  function displayPage(matches, page) {
    const size = 10;
    const visible = new Set(matches.slice(page * size, (page + 1) * size));
    for (const row of rows.rows) {
      row.hidden = !visible.has(row);
    }
    get("solid-count").textContent = matches.length
      ? (page * size + 1) + "–" + Math.min((page + 1) * size, matches.length) + " من " + matches.length
      : "مفيش جسم مطابق للبحث";
    renderPager("solid-pages", page, matches.length, size, next => displayPage(matches, next));
  }
  search.oninput = () => displayPage(matchedRows(), 0);
  revealSolidRow = index => {
    let matches = matchedRows();
    let position = matches.findIndex(row => Number(row.dataset.solidIndex) === index);
    if (position < 0) {
      search.value = "";
      matches = matchedRows();
      position = matches.findIndex(row => Number(row.dataset.solidIndex) === index);
    }
    if (position >= 0) displayPage(matches, Math.floor(position / 10));
  };
  search.oninput();
  const nodes = data.assembly?.objects ?? [];
  get("assembly-details").hidden = !nodes.length;
  get("assembly-details").open = false;
  get("assembly-names").replaceChildren(...nodes.map(node => {
    const item = document.createElement("li");
    item.dir = "auto";
    item.textContent = node.imported_label + " · " + node.freecad_type;
    return item;
  }));
  const canvas = get("model-canvas");
  const error = get("preview-error");
  canvas.hidden = false;
  error.hidden = true;
  activeViewer = null;
  try {
    if (preview?.status !== "available") {
      throw new Error(preview?.status === "too_complex" ? "الموديل أكبر من حد المعاينة. القياسات متاحة في الجدول." : "المعاينة مش متاحة للنتيجة دي.");
    }
    viewer ??= new CadViewer(canvas);
    viewer.setMeshes(preview.meshes);
    activeViewer = viewer;
  } catch (problem) {
    canvas.hidden = true;
    error.textContent = problem.message;
    error.hidden = false;
  }
  for (const name of ["zoom-in", "zoom-out", "reset-view"]) get(name).disabled = !activeViewer;
  showSolid(null);
  renderInsights(data);
  renderComparisonDimensions(data);
}
