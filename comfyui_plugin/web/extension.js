import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const LIBRARIES = {
  pose: {
    key: "pose",
    label: "姿势库",
    shortLabel: "姿势",
    defaultId: "full_single_P015_front",
    titleField: "姿势名称",
    primaryField: "分类",
    secondaryField: "角度",
    primaryPlaceholder: "全部动作分类",
    secondaryPlaceholder: "全部视角",
  },
  costume: {
    key: "costume",
    label: "服装库",
    shortLabel: "服装",
    defaultId: "shisei-C001",
    titleField: "服装名称",
    primaryField: "一级分类",
    secondaryField: "分类",
    primaryPlaceholder: "全部类型",
    secondaryPlaceholder: "全部服装分类",
  },
  portrait: {
    key: "portrait",
    label: "人像库",
    shortLabel: "人像",
    defaultId: "f71f980dde3",
    titleField: "发型名称",
    primaryField: "发长",
    secondaryField: "分区",
    primaryPlaceholder: "全部发长",
    secondaryPlaceholder: "全部分区",
  },
};

const NODE_LIB_MAP = {
  FashionPoseGalleryNode: "pose",
  FashionCostumeGalleryNode: "costume",
  FashionPortraitGalleryNode: "portrait",
  FashionCharacterRecipeNode: "recipe",
};

const catalogueCache = {};
const PAGE_SIZE = 60;

function injectStylesheet() {
  if (document.getElementById("fsg-comfy-styles")) return;
  const link = document.createElement("link");
  link.id = "fsg-comfy-styles";
  link.rel = "stylesheet";
  link.href = new URL("./style.css", import.meta.url).href;
  document.head.appendChild(link);
}

async function fetchCatalogue(lib) {
  if (catalogueCache[lib]) return catalogueCache[lib];
  const resp = await api.fetchApi(
    `/fashion_studio_gallery/catalogue?library=${encodeURIComponent(lib)}`
  );
  if (!resp.ok) {
    throw new Error(`加载 ${lib} 图库失败: HTTP ${resp.status}`);
  }
  const data = await resp.json();
  catalogueCache[lib] = (data.items || []).map((item) => lib === "costume" ? { ...item, 一级分类: item["一级分类"] || "现实" } : item);
  return catalogueCache[lib];
}

function getThumbUrl(lib, id, relPath, useDepth = false) {
  if (!relPath && lib === "costume") relPath = catalogueCache.costume?.find((r) => r.id === id)?.缩略图;
  const depthParam = lib === "pose" && useDepth ? "&depth=1" : "";
  if (relPath) {
    return `/fashion_studio_gallery/image?path=${encodeURIComponent(relPath)}${depthParam}`;
  }
  return `/fashion_studio_gallery/image?library=${encodeURIComponent(lib)}&id=${encodeURIComponent(id)}&kind=thumb${depthParam}`;
}

function getItemTitle(lib, item) {
  const cfg = LIBRARIES[lib];
  return (
    item[cfg.titleField] ||
    item["标题"] ||
    item["姿势名称"] ||
    item["服装名称"] ||
    item["发型名称"] ||
    item.id
  );
}

function findWidget(node, name) {
  return (node.widgets || []).find((w) => w.name === name);
}

function setWidgetValue(node, name, value) {
  const w = findWidget(node, name);
  if (!w) return;
  w.value = value;
  if (typeof w.callback === "function") {
    w.callback(value);
  }
  app.graph.setDirtyCanvas(true, true);
}

class FashionGalleryModal {
  constructor() {
    this.backdrop = null;
    this.activeLib = "pose";
    this.targetNode = null;
    this.mode = "single"; // "single" | "recipe"
    this.useDepth = false;
    this.searchQuery = "";
    this.primaryFilter = "";
    this.secondaryFilter = "";
    this.page = 1;
    this.costumeView = "front";
    this.recipeSelection = {
      portrait: LIBRARIES.portrait.defaultId,
      costume: LIBRARIES.costume.defaultId,
      pose: LIBRARIES.pose.defaultId,
    };
  }

  async open({ node = null, initialLib = "pose", mode = "single" } = {}) {
    injectStylesheet();
    this.targetNode = node;
    this.mode = mode;
    this.activeLib = initialLib;
    this.page = 1;

    if (node) {
      this.costumeView = findWidget(node, "costume_view")?.value || "front";
      this.useDepth = Boolean(findWidget(node, "use_depth")?.value);
      if (mode === "recipe") {
        this.recipeSelection.portrait =
          findWidget(node, "portrait_id")?.value ||
          LIBRARIES.portrait.defaultId;
        this.recipeSelection.costume =
          findWidget(node, "costume_id")?.value || LIBRARIES.costume.defaultId;
        this.recipeSelection.pose =
          findWidget(node, "pose_id")?.value || LIBRARIES.pose.defaultId;
      } else {
        const currentId =
          findWidget(node, "image_id")?.value ||
          LIBRARIES[initialLib].defaultId;
        this.recipeSelection[initialLib] = currentId;
      }
    }

    this.renderShell();
    await this.switchLibrary(this.activeLib);
  }

  close() {
    if (this.backdrop) {
      this.backdrop.remove();
      this.backdrop = null;
    }
  }

  renderShell() {
    this.close();
    const backdrop = document.createElement("div");
    backdrop.className = "fsg-modal-backdrop";
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) this.close();
    });

    backdrop.innerHTML = `
      <div class="fsg-modal">
        <div class="fsg-header">
          <div class="fsg-title-group">
            <div>
              <h3 class="fsg-title">AI 角色三合一参考图集 (ComfyUI 选图器)</h3>
            </div>
          </div>
          <div class="fsg-tabs" id="fsg-tabs"></div>
          <button class="fsg-btn" id="fsg-close-btn">关闭 ✕</button>
        </div>
        <div class="fsg-toolbar">
          <input class="fsg-search-input" id="fsg-search" type="text" placeholder="搜索中文标题、动作、服装、发型、编号 (如: 坐姿 / 水手服 / 双马尾 / shisei-C001)..." />
          <select class="fsg-select" id="fsg-filter-primary"></select>
          <select class="fsg-select" id="fsg-filter-secondary"></select>
          <button class="fsg-btn" id="fsg-depth-btn">${this.useDepth ? "🌗 深度图 (Depth)" : "🗿 服装人台"}</button>
          <button class="fsg-btn" id="fsg-random-btn">🎲 随机抽一张</button>
          <button class="fsg-btn" id="fsg-reset-btn">重置筛选</button>
        </div>
        <div class="fsg-grid-wrap">
          <div class="fsg-grid" id="fsg-grid"></div>
        </div>
        <div class="fsg-footer">
          <div class="fsg-recipe-slots" id="fsg-recipe-slots"></div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button class="fsg-btn" id="fsg-prev-page">上一页</button>
            <span id="fsg-page-info" style="font-size:12px;color:#9ca3af;">1 / 1</span>
            <button class="fsg-btn" id="fsg-next-page">下一页</button>
            <button class="fsg-btn fsg-btn-primary" id="fsg-apply-btn">确认应用到节点</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    this.backdrop = backdrop;

    backdrop
      .querySelector("#fsg-close-btn")
      .addEventListener("click", () => this.close());

    const searchInput = backdrop.querySelector("#fsg-search");
    searchInput.addEventListener("input", (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this.page = 1;
      this.renderGrid();
    });

    backdrop
      .querySelector("#fsg-filter-primary")
      .addEventListener("change", (e) => {
        this.primaryFilter = e.target.value;
        this.secondaryFilter = "";
        this.populateFilters();
        this.page = 1;
        this.renderGrid();
      });

    backdrop
      .querySelector("#fsg-filter-secondary")
      .addEventListener("change", (e) => {
        this.secondaryFilter = e.target.value;
        this.page = 1;
        this.renderGrid();
      });

    const depthBtn = backdrop.querySelector("#fsg-depth-btn");
    depthBtn.addEventListener("click", () => {
      this.useDepth = !this.useDepth;
      depthBtn.textContent = this.useDepth ? "🌗 深度图 (Depth)" : "🗿 服装人台";
      if (this.targetNode) {
        setWidgetValue(this.targetNode, "costume_view", this.costumeView);
      setWidgetValue(this.targetNode, "use_depth", this.useDepth);
      }
      this.renderGrid();
      this.renderFooterSlots();
    });

    backdrop
      .querySelector("#fsg-random-btn")
      .addEventListener("click", () => this.pickRandom());

    backdrop.querySelector("#fsg-reset-btn").addEventListener("click", () => {
      this.searchQuery = "";
      this.primaryFilter = "";
      this.secondaryFilter = "";
      searchInput.value = "";
      this.page = 1;
      this.populateFilters();
      this.renderGrid();
    });

    backdrop.querySelector("#fsg-prev-page").addEventListener("click", () => {
      if (this.page > 1) {
        this.page--;
        this.renderGrid();
      }
    });

    backdrop.querySelector("#fsg-next-page").addEventListener("click", () => {
      const totalPages = Math.max(
        1,
        Math.ceil(this.getFilteredItems().length / PAGE_SIZE)
      );
      if (this.page < totalPages) {
        this.page++;
        this.renderGrid();
      }
    });

    backdrop
      .querySelector("#fsg-apply-btn")
      .addEventListener("click", () => this.applyAndClose());
  }

  renderTabs() {
    const tabsEl = this.backdrop.querySelector("#fsg-tabs");
    tabsEl.innerHTML = "";
    Object.values(LIBRARIES).forEach((libCfg) => {
      const btn = document.createElement("button");
      btn.className = `fsg-tab-btn ${this.activeLib === libCfg.key ? "active" : ""}`;
      btn.textContent = libCfg.label;
      btn.addEventListener("click", () => this.switchLibrary(libCfg.key));
      tabsEl.appendChild(btn);
    });
  }

  async switchLibrary(lib) {
    this.activeLib = lib;
    this.primaryFilter = "";
    this.secondaryFilter = "";
    this.page = 1;
    this.renderTabs();

    const gridEl = this.backdrop.querySelector("#fsg-grid");
    gridEl.innerHTML = `<div style="padding:40px;color:#9ca3af;">正在加载 ${LIBRARIES[lib].label}...</div>`;

    await fetchCatalogue(lib);
    this.populateFilters();
    this.renderGrid();
    this.renderFooterSlots();
  }

  populateFilters() {
    const items = catalogueCache[this.activeLib] || [];
    const cfg = LIBRARIES[this.activeLib];

    const primarySet = new Set();
    const secondarySet = new Set();
    items.forEach((it) => {
      if (cfg.primaryField && it[cfg.primaryField]) {
        primarySet.add(it[cfg.primaryField]);
      }
      if (cfg.secondaryField && it[cfg.secondaryField] && (!this.primaryFilter || it[cfg.primaryField] === this.primaryFilter)) {
        secondarySet.add(it[cfg.secondaryField]);
      }
    });

    const pSelect = this.backdrop.querySelector("#fsg-filter-primary");
    pSelect.innerHTML = `<option value="">${cfg.primaryPlaceholder}</option>`;
    Array.from(primarySet).forEach((val) => {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = val;
      pSelect.appendChild(opt);
    });
    pSelect.value = this.primaryFilter;

    const sSelect = this.backdrop.querySelector("#fsg-filter-secondary");
    if (!cfg.secondaryField) {
      sSelect.style.display = "none";
    } else {
      sSelect.style.display = "";
      sSelect.innerHTML = `<option value="">${cfg.secondaryPlaceholder}</option>`;
      Array.from(secondarySet).forEach((val) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = val;
        sSelect.appendChild(opt);
      });
      sSelect.value = this.secondaryFilter;
    }
  }

  getFilteredItems() {
    const items = catalogueCache[this.activeLib] || [];
    const cfg = LIBRARIES[this.activeLib];
    const q = this.searchQuery;

    return items.filter((it) => {
      if (
        this.primaryFilter &&
        cfg.primaryField &&
        it[cfg.primaryField] !== this.primaryFilter
      ) {
        return false;
      }
      if (
        this.secondaryFilter &&
        cfg.secondaryField &&
        it[cfg.secondaryField] !== this.secondaryFilter
      ) {
        return false;
      }
      if (q) {
        const title = getItemTitle(this.activeLib, it);
        const hay =
          `${it.id || ""} ${title} ${it["检索"] || ""} ${it["分类"] || ""}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }

  renderGrid() {
    const filtered = this.getFilteredItems();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (this.page > totalPages) this.page = totalPages;

    const start = (this.page - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);

    const pageInfo = this.backdrop.querySelector("#fsg-page-info");
    pageInfo.textContent = `第 ${this.page} / ${totalPages} 页（共 ${filtered.length} 项）`;

    const gridEl = this.backdrop.querySelector("#fsg-grid");
    gridEl.innerHTML = "";

    const selectedId = this.recipeSelection[this.activeLib];
    const cfg = LIBRARIES[this.activeLib];

    slice.forEach((original) => {
      const chosenView = original.views?.find((v) => v.id === this.costumeView) || original.views?.[0];
      const item = chosenView ? { ...original, ...chosenView, id: original.id } : original;
      const card = document.createElement("div");
      card.className = `fsg-card ${item.id === selectedId ? "selected" : ""}`;
      const title = getItemTitle(this.activeLib, item);
      const badge =
        (cfg.secondaryField && item[cfg.secondaryField]) ||
        item[cfg.primaryField] ||
        "";
      const subText =
        (item[cfg.primaryField] || "") +
        (cfg.secondaryField && item[cfg.secondaryField]
          ? ` · ${item[cfg.secondaryField]}`
          : "");

      card.innerHTML = `
        <div class="fsg-card-img-wrap">
          <img class="fsg-card-img" loading="lazy" src="${getThumbUrl(this.activeLib, item.id, item["缩略图"], this.useDepth)}" alt="${title}" />
          <span class="fsg-card-id">#${item.id}</span>
          ${badge ? `<span class="fsg-card-badge">${badge}</span>` : ""}
        </div>
        <div class="fsg-card-meta">
          <div class="fsg-card-title" title="${title}">${title}</div>
          <div class="fsg-card-sub">${subText}</div>
        </div>
      `;

      if (original.views?.length) {
        const select = document.createElement("select");
        select.className = "fsg-select";
        select.setAttribute("aria-label", "服装视角");
        original.views.forEach((view) => {
          const option = document.createElement("option");
          option.value = view.id; option.textContent = view.label;
          select.appendChild(option);
        });
        select.value = chosenView.id;
        select.addEventListener("click", (e) => e.stopPropagation());
        select.addEventListener("change", () => { this.costumeView = select.value; this.recipeSelection.costume = item.id; this.renderGrid(); this.renderFooterSlots(); });
        card.appendChild(select);
      }
      card.addEventListener("click", () => {
        this.recipeSelection[this.activeLib] = item.id;
        if (this.activeLib === "costume") this.costumeView = chosenView?.id || "front";
        if (this.mode === "single") {
          this.applyAndClose();
        } else {
          this.renderGrid();
          this.renderFooterSlots();
        }
      });

      gridEl.appendChild(card);
    });
  }

  renderFooterSlots() {
    const slotsEl = this.backdrop.querySelector("#fsg-recipe-slots");
    slotsEl.innerHTML = "";
    ["portrait", "costume", "pose"].forEach((libKey) => {
      const id = this.recipeSelection[libKey];
      const row = catalogueCache[libKey]?.find((r) => r.id === id);
      const view = row?.views?.find((v) => v.id === this.costumeView) || row?.views?.[0];
      const pill = document.createElement("div");
      pill.className = `fsg-slot-pill ${this.activeLib === libKey ? "active" : ""}`;
      pill.innerHTML = `
        <img src="${getThumbUrl(libKey, id, view?.缩略图 || row?.缩略图, this.useDepth)}" alt="${id}" />
        <div>
          <div style="font-weight:600;color:#fff;">${LIBRARIES[libKey].shortLabel}</div>
          <div style="color:#9ca3af;font-family:monospace;">#${id}</div>
        </div>
      `;
      pill.addEventListener("click", () => this.switchLibrary(libKey));
      slotsEl.appendChild(pill);
    });
  }

  pickRandom() {
    const filtered = this.getFilteredItems();
    if (!filtered.length) return;
    const rand = filtered[Math.floor(Math.random() * filtered.length)];
    this.recipeSelection[this.activeLib] = rand.id;
    if (this.activeLib === "costume") this.costumeView = rand.views?.find((v) => v.id === "front")?.id || rand.views?.[0]?.id || "front";
    this.renderGrid();
    this.renderFooterSlots();
    if (this.mode === "single") {
      this.applyAndClose();
    }
  }

  applyAndClose() {
    if (this.targetNode) {
      setWidgetValue(this.targetNode, "costume_view", this.costumeView);
      setWidgetValue(this.targetNode, "use_depth", this.useDepth);
      if (this.mode === "recipe") {
        setWidgetValue(
          this.targetNode,
          "portrait_id",
          this.recipeSelection.portrait
        );
        setWidgetValue(
          this.targetNode,
          "costume_id",
          this.recipeSelection.costume
        );
        setWidgetValue(this.targetNode, "pose_id", this.recipeSelection.pose);
      } else {
        setWidgetValue(
          this.targetNode,
          "image_id",
          this.recipeSelection[this.activeLib]
        );
      }
      if (typeof this.targetNode.pcaRefreshPreview === "function") {
        this.targetNode.pcaRefreshPreview();
      }
    } else if (window.LiteGraph) {
      const node = window.LiteGraph.createNode("FashionCharacterRecipeNode");
      if (node) {
        app.graph.add(node);
        node.pos = [200, 200];
        setWidgetValue(node, "portrait_id", this.recipeSelection.portrait);
        setWidgetValue(node, "costume_id", this.recipeSelection.costume);
        setWidgetValue(node, "costume_view", this.costumeView);
        setWidgetValue(node, "pose_id", this.recipeSelection.pose);
        if (typeof node.pcaRefreshPreview === "function") {
          node.pcaRefreshPreview();
        }
      }
    }
    this.close();
  }
}

const modalInstance = new FashionGalleryModal();

function attachNodePreviewWidget(node, nodeKind) {
  injectStylesheet();
  const container = document.createElement("div");
  container.className = "fsg-node-preview";

  const refresh = () => {
    container.innerHTML = "";
    const useDepth = Boolean(findWidget(node, "use_depth")?.value);
    if (nodeKind === "recipe") {
      const slots = [
        {
          lib: "portrait",
          label: "人像",
          val:
            findWidget(node, "portrait_id")?.value ||
            LIBRARIES.portrait.defaultId,
        },
        {
          lib: "costume",
          label: "服装",
          val:
            findWidget(node, "costume_id")?.value ||
            LIBRARIES.costume.defaultId,
        },
        {
          lib: "pose",
          label: useDepth ? "姿势(深度)" : "姿势",
          val: findWidget(node, "pose_id")?.value || LIBRARIES.pose.defaultId,
        },
      ];
      slots.forEach((s) => {
        const card = document.createElement("div");
        card.className = "fsg-node-thumb-card";
        card.title = `点击更换${s.label}参考图`;
        card.innerHTML = `
          <img src="${(s.lib === "costume" ? `/fashion_studio_gallery/image?library=costume&id=${encodeURIComponent(s.val)}&kind=thumb&view=${encodeURIComponent(findWidget(node, "costume_view")?.value || "front")}` : getThumbUrl(s.lib, s.val, null, useDepth))}" alt="${s.val}" />
          <div class="fsg-node-thumb-label">${s.label} #${s.val}</div>
        `;
        card.addEventListener("click", () => {
          modalInstance.open({ node, initialLib: s.lib, mode: "recipe" });
        });
        container.appendChild(card);
      });
    } else {
      const id =
        findWidget(node, "image_id")?.value || LIBRARIES[nodeKind].defaultId;
      const card = document.createElement("div");
      card.className = "fsg-node-thumb-card";
      card.title = "点击打开图库选图";
      card.innerHTML = `
        <img src="${(nodeKind === "costume" ? `/fashion_studio_gallery/image?library=costume&id=${encodeURIComponent(id)}&kind=thumb&view=${encodeURIComponent(findWidget(node, "costume_view")?.value || "front")}` : getThumbUrl(nodeKind, id, null, useDepth))}" alt="${id}" />
        <div class="fsg-node-thumb-label">${LIBRARIES[nodeKind].shortLabel}${nodeKind === "pose" && useDepth ? "(深度)" : ""} #${id}</div>
      `;
      card.addEventListener("click", () => {
        modalInstance.open({ node, initialLib: nodeKind, mode: "single" });
      });
      container.appendChild(card);
    }
  };

  node.pcaRefreshPreview = refresh;

  if (typeof node.addDOMWidget === "function") {
    node.addDOMWidget("pca_preview", "preview", container, {
      serialize: false,
      hideOnZoom: false,
    });
  }

  ["image_id", "portrait_id", "costume_id", "pose_id", "use_depth", "costume_view"].forEach((wName) => {
    const w = findWidget(node, wName);
    if (w) {
      const origCb = w.callback;
      w.callback = function () {
        if (typeof origCb === "function") origCb.apply(this, arguments);
        refresh();
      };
    }
  });

  refresh();
}

app.registerExtension({
  name: "PoseCharacterAtlas.Gallery",
  async beforeRegisterNodeDef(nodeType, nodeData) {
    const nodeKind = NODE_LIB_MAP[nodeData.name];
    if (!nodeKind) return;

    const origOnNodeCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      const r = origOnNodeCreated
        ? origOnNodeCreated.apply(this, arguments)
        : undefined;

      const btnLabel =
        nodeKind === "recipe"
          ? "🎨 打开三合一选图器"
          : `🖼️ 打开${LIBRARIES[nodeKind].shortLabel}图库选图`;

      this.addWidget("button", btnLabel, null, () => {
        modalInstance.open({
          node: this,
          initialLib: nodeKind === "recipe" ? "portrait" : nodeKind,
          mode: nodeKind === "recipe" ? "recipe" : "single",
        });
      });

      attachNodePreviewWidget(this, nodeKind);
      if (this.size && this.size[1] < 340) {
        this.setSize([Math.max(this.size[0], 310), 360]);
      }
      return r;
    };
  },
});
