const projectFiles = new Map();
let activeFileId = null;
let fileStore;

function updateFileTree() {
  get("step-files").replaceChildren();
  get("dxf-files").replaceChildren();
  get("excel-files").replaceChildren();
  for (const record of projectFiles.values()) {
    const row = document.createElement("div");
    row.className = "file-entry";
    const open = document.createElement("button");
    open.type = "button";
    open.className = "file-open";
    open.textContent = record.file.name;
    open.setAttribute("aria-current", String(record.id === activeFileId));
    open.onclick = () => {
      if (busy) return;
      activeFileId = record.id;
      switchPipeline(true);
      selectFile(record.file);
      get("bom-preview").checked = record.mode === "bom";
      runFile(record.file, record.mode, record.extras);
      updateFileTree();
    };
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "احذف " + record.file.name);
    remove.onclick = async () => {
      if (busy || remove.disabled) return;
      remove.disabled = true;
      try {
        await persistFile("delete", record.id);
        projectFiles.delete(record.id);
        if (activeFileId === record.id) {
          activeFileId = null;
          get("file").value = "";
          selectFile(null);
        }
        updateFileTree();
      } catch {
        get("file-tree-status").textContent = "تعذّر حذف نسخة الملف من المتصفح.";
        remove.disabled = false;
      }
    };
    row.append(open, remove);
    get(/\.(dxf|dwg)$/i.test(record.file.name) ? "dxf-files" : /\.(xlsx|csv)$/i.test(record.file.name) ? "excel-files" : "step-files").append(row);
  }
}

function persistFile(method, value) {
  return new Promise((resolve, reject) => {
    if (!fileStore) { resolve(); return; }
    const transaction = fileStore.transaction("files", "readwrite");
    transaction.objectStore("files")[method](value);
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
  });
}

function rememberFile(file, mode, extras) {
  const same = activeFileId && projectFiles.get(activeFileId)?.file === file;
  const id = same ? activeFileId : crypto.randomUUID();
  const record = {id, file, mode, extras};
  projectFiles.set(id, record);
  activeFileId = id;
  updateFileTree();
  persistFile("put", record).catch(() => {
    get("file-tree-status").textContent = "الملف متاح في الجلسة الحالية. تعذّر حفظه في المتصفح.";
  });
}

function initializeFileTree() {
  get("add-file").onclick = () => {
    if (busy) return;
    switchPipeline(true);
    get("file").value = "";
    get("file").click();
  };
  const request = indexedDB.open("transformer-review", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("files", {keyPath: "id"});
  request.onsuccess = () => {
    fileStore = request.result;
    const read = fileStore.transaction("files").objectStore("files").getAll();
    read.onsuccess = () => {
      for (const record of read.result) {
        if (!projectFiles.has(record.id)) projectFiles.set(record.id, record);
      }
      updateFileTree();
    };
  };
  request.onerror = () => {
    get("file-tree-status").textContent = "الملفات متاحة في الجلسة الحالية.";
  };
}
