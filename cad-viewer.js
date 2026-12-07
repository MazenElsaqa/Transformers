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
      uniform float pointSize;
      out vec3 position;
      void main() {
        vec3 p = (point - center) / radius;
        float a = angle.x, b = angle.y;
        vec3 t = vec3(cos(a)*p.x - sin(a)*p.z, p.y, sin(a)*p.x + cos(a)*p.z);
        position = vec3(t.x, cos(b)*t.y - sin(b)*t.z, sin(b)*t.y + cos(b)*t.z);
        gl_Position = vec4(position.xy * scale, -position.z * 0.45, 1.0);
        gl_PointSize = pointSize;
      }`);
    const fragment = this.shader(gl.FRAGMENT_SHADER, `#version 300 es
      precision mediump float;
      in vec3 position;
      uniform vec3 tint;
      uniform bool flatTint;
      uniform bool roundPoint;
      out vec4 color;
      void main() {
        if (roundPoint && distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;
        if (flatTint) { color = vec4(tint, 1.0); return; }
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
    this.uniforms = Object.fromEntries(["center", "angle", "scale", "radius", "tint", "flatTint", "pointSize", "roundPoint"].map(name => [name, gl.getUniformLocation(this.program, name)]));
    this.point = gl.getAttribLocation(this.program, "point");
    this.buffer = gl.createBuffer();
    this.witnessBuffer = gl.createBuffer();
    this.markerBuffer = gl.createBuffer();
    this.parts = new Map();
    this.reset();
    new ResizeObserver(() => this.draw()).observe(canvas);
    canvas.addEventListener("pointerdown", event => {
      if (event.button !== 0 || this.drag) return;
      this.drag = {id:event.pointerId, startX:event.clientX, startY:event.clientY,
                   x:event.clientX, y:event.clientY, moved:false};
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
      const drag = this.drag;
      if (!drag) {
        if (event.pointerType !== "touch") this.onHover?.(event.clientX, event.clientY);
        return;
      }
      if (drag.id !== event.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return;
      drag.moved = true;
      this.setHover(null);
      this.orbit((event.clientX - drag.x) * 0.012, (event.clientY - drag.y) * 0.012);
      drag.x = event.clientX;
      drag.y = event.clientY;
    });
    canvas.addEventListener("pointerleave", () => this.onHover?.());
    canvas.addEventListener("pointerup", event => {
      const drag = this.drag;
      if (!drag || drag.id !== event.pointerId) return;
      this.drag = null;
      if (!drag.moved) this.onPick?.(event.clientX, event.clientY);
    });
    canvas.addEventListener("lostpointercapture", event => {
      if (this.drag?.id === event.pointerId) this.drag = null;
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
    this.hasWitness = false;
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
    this.vertices = values;
    this.markers = [];
    this.hovered = null;
    this.pointMeasurement = [];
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

  setHover(index) {
    if (this.hovered === index) return;
    this.hovered = index;
    this.draw();
  }

  setWitness(points) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.witnessBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points.flat()), gl.STATIC_DRAW);
    this.hasWitness = true;
    this.draw();
  }

  projection() {
    const rect = this.canvas.getBoundingClientRect();
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const span = Math.min(width, height) * this.zoom * 0.91 / (2 * this.radius);
    const ca = Math.cos(this.yaw), sa = Math.sin(this.yaw);
    const cb = Math.cos(this.pitch), sb = Math.sin(this.pitch);
    return (x, y, z) => {
      x -= this.center[0];
      y -= this.center[1];
      z -= this.center[2];
      const tx = ca * x - sa * z;
      const tz = sa * x + ca * z;
      return [rect.left + this.canvas.clientLeft + width / 2 + span * tx,
              rect.top + this.canvas.clientTop + height / 2 - span * (cb * y - sb * tz),
              sb * y + cb * tz];
    };
  }

  pick(x, y, snap = false) {
    if (!this.count) return null;
    const project = this.projection();
    if (snap) {
      let distance = 12;
      let nearest;
      for (const marker of this.markers) {
        const [px, py] = project(...marker.point_mm);
        const delta = Math.hypot(x - px, y - py);
        if (delta < distance) { distance = delta; nearest = marker; }
      }
      if (nearest) return nearest;
    }
    let hit = null;
    let bestDepth = -Infinity;
    const points = this.vertices;
    for (const [id, [first, count]] of this.parts) {
      if (hit?.solid_index === this.highlight && id !== this.highlight) continue;
      for (let i = first * 3, end = (first + count) * 3; i < end; i += 9) {
        const a = project(points[i], points[i + 1], points[i + 2]);
        const b = project(points[i + 3], points[i + 4], points[i + 5]);
        const c = project(points[i + 6], points[i + 7], points[i + 8]);
        if (x < Math.min(a[0], b[0], c[0]) || x > Math.max(a[0], b[0], c[0]) ||
            y < Math.min(a[1], b[1], c[1]) || y > Math.max(a[1], b[1], c[1])) continue;
        const determinant = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        if (Math.abs(determinant) < 1e-8) continue;
        const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / determinant;
        const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / determinant;
        const w = 1 - u - v;
        if (Math.min(u, v, w) < -1e-8) continue;
        const depth = a[2] * u + b[2] * v + c[2] * w;
        const highlighted = id === this.highlight && hit?.solid_index !== id;
        if (depth <= bestDepth && !highlighted) continue;
        bestDepth = depth;
        hit = {solid_index:id, point_mm:[0,1,2].map(axis =>
          u * points[i + axis] + v * points[i + 3 + axis] + w * points[i + 6 + axis])};
      }
    }
    return hit;
  }

  drawMarkers(points, color, line = false) {
    if (!points.length) return;
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1i(this.uniforms.flatTint, 1);
    gl.uniform3fv(this.uniforms.tint, color);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.markerBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points.flat()), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(this.point, 3, gl.FLOAT, false, 0, 0);
    if (line && points.length === 2) gl.drawArrays(gl.LINES, 0, 2);
    gl.uniform1i(this.uniforms.roundPoint, 1);
    gl.uniform1f(this.uniforms.pointSize, 16);
    gl.uniform3fv(this.uniforms.tint, color.map(channel => channel * 0.45));
    gl.drawArrays(gl.POINTS, 0, points.length);
    gl.uniform1f(this.uniforms.pointSize, 8);
    gl.uniform3fv(this.uniforms.tint, color);
    gl.drawArrays(gl.POINTS, 0, points.length);
    gl.uniform1i(this.uniforms.roundPoint, 0);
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
    gl.uniform1i(uniforms.flatTint, 0);
    gl.uniform1i(uniforms.roundPoint, 0);
    gl.uniform1f(uniforms.pointSize, 8);
    gl.uniform3f(uniforms.tint, 0.67, 0.67, 0.67);
    gl.drawArrays(gl.TRIANGLES, 0, this.count);
    if (this.hovered !== this.highlight && this.parts.has(this.hovered)) {
      gl.depthFunc(gl.LEQUAL);
      gl.uniform3f(uniforms.tint, 1, 0.65, 0.39);
      gl.drawArrays(gl.TRIANGLES, ...this.parts.get(this.hovered));
      gl.depthFunc(gl.LESS);
    }
    if (this.parts.has(this.highlight)) {
      // Show the selected solid through any covers, while retaining its own depth.
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(uniforms.tint, 1.0, 0.23, 0.27);
      gl.drawArrays(gl.TRIANGLES, ...this.parts.get(this.highlight));
    }
    if (this.hasWitness) {
      gl.disable(gl.DEPTH_TEST);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.witnessBuffer);
      gl.vertexAttribPointer(this.point, 3, gl.FLOAT, false, 0, 0);
      gl.uniform1i(uniforms.flatTint, 1);
      gl.uniform3f(uniforms.tint, 1, 0.9, 0.25);
      gl.drawArrays(gl.LINES, 0, 2);
      gl.drawArrays(gl.POINTS, 0, 2);
    }
    this.drawMarkers(this.markers.map(marker => marker.point_mm), [1, 0.26, 0.44]);
    this.drawMarkers(this.pointMeasurement.map(marker => marker.point_mm), [0.25, 1, 0.96], true);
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
  if (solid.planar_faces?.length) {
    const faces = [...solid.planar_faces].sort((a, b) => b.area_mm2 - a.area_mm2).slice(0, 6);
    properties.push(["أرقام أكبر الأوجه المستوية", faces.map(f => f.face_index).join("، ")]);
  }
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

function setupPreviewTools(data) {
  const current = activeViewer;
  const buttons = {hand:get("pick-hand"), object:get("pick-object"),
    measure:get("pick-measure"), mark:get("pick-mark")};
  const clear = get("clear-picks");
  const message = get("pick-status");
  const list = get("connection-points");
  list.replaceChildren();
  message.textContent = "";
  let tool = "object";
  let pointId = 0;
  let history = [];
  let hoverTime = -Infinity;
  const hints = {hand:"اسحب عشان تدوّر الموديل.",
    object:"اضغط على جسم عشان تعرض بياناته.",
    measure:"اختار أول نقطة على الموديل أو على علامة مضيئة.",
    mark:"اضغط على الموديل عشان تحط علامة مضيئة لنقطة ربط."};
  function changeMode(next) {
    tool = next;
    current?.setHover(null);
    get("model-canvas").dataset.tool = next;
    for (const [key, button] of Object.entries(buttons)) {
      button.setAttribute("aria-pressed", String(key === next));
    }
    message.textContent = current ? hints[next] : "";
  }
  for (const [key, button] of Object.entries(buttons)) {
    button.disabled = !current;
    button.onclick = () => changeMode(key);
  }
  clear.disabled = !current;
  changeMode("object");
  if (!current) return;

  function openSolid(index) {
    revealSolidRow(index);
    get("solid-rows").querySelector('[data-solid-index="' + index + '"] button')?.click();
    const panel = get("solid-details");
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollIntoView({block:"nearest", behavior:reduceMotion ? "instant" : "smooth"});
    if (!reduceMotion) panel.animate(
      [{backgroundColor:"#ffe1d1", transform:"translateY(3px)"}, {backgroundColor:"#f4f4f4", transform:"translateY(0)"}],
      {duration:240, easing:"ease-out"}
    );
  }

  current.onHover = (x, y) => {
    if (tool !== "object" || current.drag) return;
    if (x == null) {
      current.setHover(null);
      message.textContent = hints.object;
      return;
    }
    const now = performance.now();
    if (now - hoverTime < 35) return;
    hoverTime = now;
    const hit = current.pick(x, y);
    current.setHover(hit?.solid_index ?? null);
    message.textContent = hit ? "اضغط لفحص الجسم " + hit.solid_index + "." : hints.object;
  };

  function removeMarker(id) {
    current.markers = current.markers.filter(marker => marker.id !== id);
    list.querySelector('[data-marker-id="' + id + '"]')?.remove();
    history = history.filter(action => action.marker !== id);
    if (current.markers.length) data.preview_connection_points = current.markers;
    else delete data.preview_connection_points;
    if (current.pointMeasurement.some(point => point.id === id)) {
      current.pointMeasurement = [];
      delete data.preview_point_distance;
    }
    message.textContent = "اتمسحت نقطة الربط " + id + ".";
    current.draw();
    renderJson();
  }

  get("model-canvas").closest(".preview").onkeydown = event => {
    if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== "z" || !history.length) return;
    event.preventDefault();
    const action = history.pop();
    if (action.marker != null) {
      removeMarker(action.marker);
      return;
    }
    const survivors = new Set(current.markers.map(marker => marker.id));
    current.pointMeasurement = action.points.filter(point => point.id == null || survivors.has(point.id));
    if (action.measurement && current.pointMeasurement.length === 2) data.preview_point_distance = action.measurement;
    else delete data.preview_point_distance;
    message.textContent = "اتلغى آخر اختيار نقطة قياس.";
    current.draw();
    renderJson();
  };

  clear.onclick = () => {
    history = [];
    current.markers = [];
    current.pointMeasurement = [];
    delete data.preview_connection_points;
    delete data.preview_point_distance;
    list.replaceChildren();
    changeMode(tool);
    current.draw();
    renderJson();
  };
  current.onPick = (x, y) => {
    if (tool === "hand") return;
    const hit = current.pick(x, y, tool === "measure");
    if (!hit) {
      message.textContent = "اضغط على سطح ظاهر في المعاينة.";
      return;
    }
    if (tool === "object") {
      openSolid(hit.solid_index);
      return;
    }
    if (tool === "mark") {
      const marker = {...hit, id:++pointId};
      current.markers.push(marker);
      history.push({marker:marker.id});
      data.preview_connection_points = current.markers;
      const entry = document.createElement("button");
      entry.type = "button";
      entry.textContent = "نقطة " + marker.id + " · الجسم " + marker.solid_index;
      entry.title = marker.point_mm.map(value => numberFormat.format(value)).join(", ") + " مم";
      entry.onclick = () => openSolid(marker.solid_index);
      const row = document.createElement("div");
      row.className = "point-entry";
      row.dataset.markerId = marker.id;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.title = "مسح نقطة " + marker.id;
      remove.setAttribute("aria-label", remove.title);
      remove.onclick = () => { removeMarker(marker.id); get("model-canvas").focus({preventScroll:true}); };
      row.append(entry, remove);
      list.append(row);
      message.textContent = "اتعلّمت نقطة الربط " + marker.id + " على الجسم " + marker.solid_index + ".";
    } else {
      history.push({points:[...current.pointMeasurement], measurement:data.preview_point_distance});
      if (current.pointMeasurement.length === 2) {
        current.pointMeasurement = [];
        delete data.preview_point_distance;
      }
      current.pointMeasurement.push(hit);
      if (current.pointMeasurement.length === 2) {
        const [a, b] = current.pointMeasurement;
        const value = Math.hypot(...a.point_mm.map((point, i) => point - b.point_mm[i]));
        data.preview_point_distance = {value_mm:value, points:[a,b], method:"display_mesh_point_to_point"};
        message.textContent = "المسافة التقريبية بين النقطتين: " + numberFormat.format(value) + " مم.";
      } else {
        message.textContent = "اتحددت أول نقطة. اختار النقطة التانية.";
      }
    }
    current.draw();
    renderJson();
  };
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
  setupPreviewTools(data);
  renderInsights(data);
  renderComparisonDimensions(data);
}
