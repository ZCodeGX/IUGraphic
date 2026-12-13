(() => {
  "use strict";

  const starterZml = `<zml>
  <style src="inventory.zss"/>
  <div id="title-bar">
    <label id="title" text="IUGraphic · Inventario"/>
  </div>
  <div id="panel">
    <div id="panel-inner">
      <label id="crafting-label" text="Fabricación"/>
      <div id="crafting-grid">
        <div class="slot"/><div class="slot"/>
        <div class="slot"/><div class="slot"/>
      </div>
      <div id="output-slot" class="slot"/>
      <div id="inventory-grid">
        <div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/>
        <div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/>
        <div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/>
      </div>
      <div id="hotbar">
        <div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/><div class="slot"/>
      </div>
    </div>
  </div>
</zml>`;

  const starterZss = `zml { width: 600px; height: 566px; bg: #30344f; }
#title-bar { x: 0px; y: 0px; width: 600px; height: 68px; bg: #30344f; position: absolute; }
#title { x: 0px; y: 10px; width: 600px; height: 42px; color: #f3f3f3; font-family: monospace; font-size: 20px; font-bold: true; text-align: center; valign: middle; }
#panel { x: 30px; y: 68px; width: 540px; height: 478px; bg: #373737; position: absolute; }
#panel-inner { x: 14px; y: 14px; width: 512px; height: 450px; bg: #c6c6c6; position: absolute; border-top: 2px #ffffff; border-left: 2px #ffffff; border-right: 2px #555555; border-bottom: 2px #555555; }
#crafting-label { x: 248px; y: 8px; width: 160px; height: 28px; color: #323232; font-size: 22px; font-bold: true; position: absolute; }
#crafting-grid { x: 248px; y: 40px; width: 120px; height: 120px; display: grid; cols: 2; rows: 2; cell-width: 60px; cell-height: 60px; position: absolute; }
#output-slot { x: 410px; y: 70px; width: 60px; height: 60px; position: absolute; }
#inventory-grid { x: 0px; y: 190px; width: 512px; height: 180px; display: grid; cols: 9; rows: 3; cell-width: 56px; cell-height: 56px; gap: 1px; position: absolute; }
#hotbar { x: 0px; y: 386px; width: 512px; height: 56px; display: grid; cols: 9; rows: 1; cell-width: 56px; cell-height: 56px; gap: 1px; position: absolute; }
.slot { bg: #8b8b8b; border: 4px #363636; bevel: sunken; }`;

  const selectorsAllowed = /^(?:[a-zA-Z][\w-]*|#[\w-]+|\.[\w-]+)(?::(?:hover|active|focus))?$/;
  const styleKeys = new Set([
    "x", "y", "left", "top", "width", "height", "position",
    "display", "layout", "cols", "rows", "cell-width", "cell-height",
    "gap", "col-gap", "row-gap", "align-self", "padding",
    "bg", "color", "border", "border-top", "border-bottom", "border-left", "border-right", "bevel",
    "font-size", "font-family", "font-bold", "font-italic", "text-align", "valign"
  ]);
  const knownTags = new Set([
    "zml", "div", "hstack", "vstack", "grid", "scroll", "label", "p",
    "h1", "h2", "h3", "h4", "h5", "h6", "button", "input",
    "progress", "slider", "image", "canvas"
  ]);
  const sizes = {
    h1: [32, 38], h2: [26, 32], h3: [22, 28], h4: [19, 25],
    h5: [17, 23], h6: [15, 21], p: [15, 23], label: [14, 22],
    button: [14, 36], input: [14, 36], progress: [14, 16], slider: [14, 24]
  };

  const get = (id) => document.getElementById(id);
  let initialized = false;
  let stageSize = { width: 600, height: 360 };

  function parseDeclarations(body, variables) {
    const result = {};
    for (const raw of body.split(";")) {
      const colon = raw.indexOf(":");
      if (colon < 1) continue;
      const key = raw.slice(0, colon).trim().toLowerCase();
      if (!styleKeys.has(key)) continue;
      let value = raw.slice(colon + 1).trim();
      for (const [name, replacement] of variables) value = value.split(name).join(replacement);
      result[key] = value;
    }
    return result;
  }

  function parseStyle(source) {
    const variables = new Map();
    for (const match of source.matchAll(/\$([\w-]+)\s*:\s*([^;]+);/g)) variables.set(`$${match[1]}`, match[2].trim());
    const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, "");
    const clean = withoutComments
      .replace(/@anim\s+[\w-]+\s*\{[\s\S]*?\}/g, "")
      .replace(/\$[\w-]+\s*:\s*[^;]+;/g, "");
    const rules = [];
    for (const match of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const declarations = parseDeclarations(match[2], variables);
      for (const selector of match[1].split(",")) {
        const normalized = selector.trim();
        if (selectorsAllowed.test(normalized)) rules.push({ selector: normalized, declarations });
      }
    }
    return rules;
  }

  function parseLength(value, total, fallback = 0, allowPercent = true) {
    if (value == null || value === "") return fallback;
    const raw = String(value).trim().toLowerCase();
    if (allowPercent && raw.endsWith("%")) {
      const pct = Number.parseFloat(raw);
      return Number.isFinite(pct) ? Math.round(total * pct / 100) : fallback;
    }
    const parsed = Number.parseFloat(raw.replace(/px$/, ""));
    return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
  }

  function colorValue(raw) {
    if (!raw) return null;
    const value = raw.trim();
    if (/^#[0-9a-f]{3}(?:[0-9a-f])?$/i.test(value) || /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value)) return value;
    if (/^(?:black|white|transparent|red|green|blue|gray|grey|yellow|orange|teal|navy)$/i.test(value)) return value;
    const rgb = value.match(/^rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*[\d.]+)?\s*\)$/i);
    return rgb ? value : null;
  }

  function matches(node, selector) {
    if (selector.includes(":")) return false;
    const base = selector.split(":")[0];
    if (base.startsWith("#")) return node.getAttribute("id") === base.slice(1);
    if (base.startsWith(".")) return (node.getAttribute("class") || "").split(/\s+/).includes(base.slice(1));
    return node.tagName.toLowerCase() === base.toLowerCase();
  }

  function specificity(selector) {
    const base = selector.split(":")[0];
    return (base.startsWith("#") ? 3 : base.startsWith(".") ? 2 : 1) + (selector.includes(":") ? 1 : 0);
  }

  function computeStyles(node, rules, presets) {
    const tag = node.tagName.toLowerCase();
    const merged = {};
    if (sizes[tag]) {
      merged["font-size"] = String(sizes[tag][0]);
      merged["font-bold"] = /^h[1-6]$/.test(tag) ? "true" : "false";
    }
    if (tag === "button") merged["text-align"] = "center";
    const presetName = (node.getAttribute("preset") || "").trim();
    if (presets.has(presetName)) Object.assign(merged, presets.get(presetName));
    rules.map((rule, order) => ({ ...rule, order }))
      .filter((rule) => matches(node, rule.selector))
      .sort((a, b) => specificity(a.selector) - specificity(b.selector) || a.order - b.order)
      .forEach((rule) => Object.assign(merged, rule.declarations));
    for (const key of ["x", "y", "width", "height", "align-self", "cols", "rows", "cell-width", "cell-height", "gap"]) {
      if (node.hasAttribute(key) && !(key in merged)) merged[key] = node.getAttribute(key);
    }
    if (("x" in merged || "y" in merged) && !("position" in merged)) merged.position = "absolute";
    return merged;
  }

  function getPresets(root, rules) {
    const presets = new Map();
    const add = (element) => {
      const name = element.getAttribute("name");
      if (!name) return;
      const values = {};
      for (const attr of Array.from(element.attributes)) {
        if (attr.name !== "name" && styleKeys.has(attr.name)) values[attr.name] = attr.value;
      }
      presets.set(name, values);
    };
    for (const child of Array.from(root.children)) {
      if (child.tagName === "preset") add(child);
      if (child.tagName === "presets") for (const preset of Array.from(child.children)) if (preset.tagName === "preset") add(preset);
    }
    return presets;
  }

  function applyVisualStyle(element, style, node) {
    const color = colorValue(style.bg);
    if (color) element.style.backgroundColor = color;
    const textColor = colorValue(style.color);
    if (textColor) element.style.color = textColor;
    const fontSize = parseLength(style["font-size"], 100, 14, false);
    element.style.fontSize = `${Math.max(8, fontSize)}px`;
    if (style["font-bold"] === "true") element.style.fontWeight = "700";
    if (style["font-italic"] === "true") element.style.fontStyle = "italic";
    const family = (style["font-family"] || "").toLowerCase();
    if (family === "monospace") element.style.fontFamily = "monospace";
    else if (family === "serif") element.style.fontFamily = "serif";
    else if (family === "sans" || family === "sans-serif") element.style.fontFamily = "sans-serif";
    element.style.textAlign = ["left", "center", "right"].includes(style["text-align"]) ? style["text-align"] : "";
    const valign = style.valign || "middle";
    element.style.display = "flex";
    element.style.alignItems = valign === "top" ? "flex-start" : valign === "bottom" ? "flex-end" : "center";
    element.style.justifyContent = style["text-align"] === "center" ? "center" : style["text-align"] === "right" ? "flex-end" : "flex-start";
    const pad = (style.padding || "").trim().split(/\s+/).filter(Boolean).map((part) => parseLength(part, 0, 0, false));
    if (pad.length === 1) element.style.padding = `${pad[0]}px`;
    if (pad.length === 2) element.style.padding = `${pad[0]}px ${pad[1]}px`;
    if (pad.length === 4) element.style.padding = `${pad[0]}px ${pad[1]}px ${pad[2]}px ${pad[3]}px`;

    for (const side of ["top", "right", "bottom", "left"]) {
      const raw = style[`border-${side}`];
      if (!raw) continue;
      const parts = raw.trim().split(/\s+/);
      const borderColor = colorValue(parts[1]) || "#4b4b4b";
      element.style[`border${side[0].toUpperCase()}${side.slice(1)}`] = `${Math.max(1, parseLength(parts[0], 0, 1, false))}px solid ${borderColor}`;
    }
    if (style.border) {
      const parts = style.border.trim().split(/\s+/);
      const borderColor = colorValue(parts[1]) || "#4b4b4b";
      element.style.border = `${Math.max(1, parseLength(parts[0], 0, 1, false))}px solid ${borderColor}`;
    }
    if (style.bevel === "sunken") element.style.borderStyle = "inset";
    if (style.bevel === "raised") element.style.borderStyle = "outset";
    if (node.tagName.toLowerCase() === "button") {
      element.style.cursor = "default";
      element.style.overflow = "hidden";
    }
  }

  function renderDocument(zmlSource, zssSource, stage) {
    const xml = new DOMParser().parseFromString(zmlSource, "application/xml");
    const parseError = xml.querySelector("parsererror");
    if (parseError) throw new Error(`ZML no válido: ${parseError.textContent.trim().split("\n")[0]}`);
    const root = xml.documentElement;
    if (!root || root.tagName !== "zml") throw new Error("La raíz del documento debe ser <zml>.");

    const rules = parseStyle(zssSource);
    const presets = getPresets(root, rules);
    const rootStyle = computeStyles(root, rules, presets);
    const width = Math.max(100, Math.min(1200, parseLength(rootStyle.width, 600, 600)));
    const height = Math.max(100, Math.min(900, parseLength(rootStyle.height, 360, 360)));
    stageSize = { width, height };
    stage.replaceChildren();
    stage.style.width = `${width}px`;
    stage.style.height = `${height}px`;
    stage.style.backgroundColor = colorValue(rootStyle.bg) || "#30344f";

    let nodeCount = 0;
    function makeElement(xmlNode, parent, x, y, widthAvailable, heightAvailable, parentStyle, forcedBox = null) {
      const tag = xmlNode.tagName.toLowerCase();
      if (tag === "style" || tag === "presets" || tag === "preset") return null;
      if (!knownTags.has(tag)) throw new Error(`Etiqueta <${tag}> fuera del subconjunto del laboratorio.`);
      nodeCount++;
      const style = computeStyles(xmlNode, rules, presets);
      const isRoot = tag === "zml";
      const isAbs = style.position === "absolute" || "x" in style || "y" in style;
      let defaults = sizes[tag] || [14, Math.max(20, heightAvailable)];
      const w = forcedBox ? forcedBox.width : Math.max(1, parseLength(style.width, widthAvailable, widthAvailable));
      const h = forcedBox ? forcedBox.height : Math.max(1, parseLength(style.height, heightAvailable, defaults[1]));
      const localX = forcedBox ? forcedBox.x : (isAbs ? x + parseLength(style.x || style.left, widthAvailable, 0) : x);
      const localY = forcedBox ? forcedBox.y : (isAbs ? y + parseLength(style.y || style.top, heightAvailable, 0) : y);
      if (isRoot) {
        stageSize = { width, height };
        let visibleCount = 0;
        for (const child of Array.from(xmlNode.children)) {
          if (["style", "presets", "preset"].includes(child.tagName)) continue;
          makeElement(child, stage, 0, 0, width, height, style);
          visibleCount++;
        }
        return { width, height, visibleCount };
      }

      const element = document.createElement(tag === "hstack" || tag === "vstack" || tag === "grid" || tag === "scroll" ? "div" : tag === "image" || tag === "canvas" ? "div" : tag);
      element.className = "preview-node";
      element.dataset.zmlTag = tag;
      element.setAttribute("aria-label", xmlNode.getAttribute("id") || tag);
      element.style.cssText = `position:absolute;left:${localX}px;top:${localY}px;width:${w}px;height:${h}px;overflow:hidden;`;
      if (["hstack", "vstack", "grid", "scroll", "image", "canvas"].includes(tag)) element.style.display = "block";
      applyVisualStyle(element, style, xmlNode);
      if (tag === "image") {
        element.style.border = "1px dashed #737583";
        element.textContent = `Imagen: ${xmlNode.getAttribute("src") || "(sin src)"}`;
        element.style.fontSize = "11px";
      } else if (tag === "canvas") {
        element.style.backgroundColor = colorValue(style.bg) || "#d8d6cc";
        element.textContent = "Canvas · requiere callback Python";
      } else if (tag === "progress") {
        const value = Math.max(0, Math.min(1, Number(xmlNode.getAttribute("value") || 0)));
        element.style.background = `linear-gradient(90deg,${colorValue(style.accent) || "#4ea8de"} ${value * 100}%,#b4b4b4 ${value * 100}%)`;
      } else if (tag === "slider") {
        element.textContent = "◉ ─────────";
        element.style.color = colorValue(style.accent) || "#4ea8de";
      } else if (tag === "input") {
        element.textContent = xmlNode.getAttribute("value") || xmlNode.getAttribute("placeholder") || "Campo de entrada";
        element.style.border = "1px solid #6b6d78";
      } else {
        const attrText = xmlNode.getAttribute("text");
        const childElements = Array.from(xmlNode.children).filter((child) => !["style", "preset", "presets"].includes(child.tagName));
        if (attrText != null) element.textContent = attrText;
        else if (!childElements.length) element.textContent = Array.from(xmlNode.childNodes).filter((child) => child.nodeType === Node.TEXT_NODE).map((child) => child.nodeValue).join(" ").replace(/\s+/g, " ").trim();
      }
      parent.append(element);

      const flowChildren = Array.from(xmlNode.children).filter((child) => !["style", "presets", "preset"].includes(child.tagName));
      const pad = (style.padding || "").trim().split(/\s+/).filter(Boolean).map((part) => parseLength(part, 0, 0, false));
      const topPad = pad.length === 1 || pad.length === 2 || pad.length === 4 ? pad[0] : 0;
      const rightPad = pad.length === 1 ? pad[0] : pad.length === 2 ? pad[1] : pad.length === 4 ? pad[1] : 0;
      const bottomPad = pad.length === 1 ? pad[0] : pad.length === 2 ? pad[0] : pad.length === 4 ? pad[2] : 0;
      const leftPad = pad.length === 1 ? pad[0] : pad.length === 2 ? pad[1] : pad.length === 4 ? pad[3] : 0;
      const innerX = localX + leftPad;
      const innerY = localY + topPad;
      const innerWidth = Math.max(1, w - leftPad - rightPad);
      const innerHeight = Math.max(1, h - topPad - bottomPad);
      const gap = parseLength(style.gap || style["col-gap"] || style["row-gap"], 0, 0, false);
      const isGrid = tag === "grid" || style.display === "grid" || style.layout === "grid";
      if (isGrid && flowChildren.length) {
        const cols = Math.max(1, Number.parseInt(style.cols || "", 10) || Math.ceil(Math.sqrt(flowChildren.length)));
        const rows = Math.max(1, Number.parseInt(style.rows || "", 10) || Math.ceil(flowChildren.length / cols));
        const cellWidth = parseLength(style["cell-width"], innerWidth, Math.max(1, Math.floor((innerWidth - gap * (cols - 1)) / cols)));
        const cellHeight = parseLength(style["cell-height"], innerHeight, Math.max(1, Math.floor((innerHeight - gap * (rows - 1)) / rows)));
        flowChildren.forEach((child, index) => {
          const cx = innerX + (index % cols) * (cellWidth + gap);
          const cy = innerY + Math.floor(index / cols) * (cellHeight + gap);
          makeElement(child, element, cx, cy, cellWidth, cellHeight, style);
        });
      } else {
        let cursorX = innerX;
        let cursorY = innerY;
        for (const child of flowChildren) {
          const childStyle = computeStyles(child, rules, presets);
          const childAbs = childStyle.position === "absolute" || "x" in childStyle || "y" in childStyle;
          const horizontal = tag === "hstack";
          const [font, defaultHeight] = sizes[child.tagName.toLowerCase()] || [14, 28];
          const childWidth = Math.max(1, parseLength(childStyle.width, innerWidth, innerWidth));
          const naturalHeight = parseLength(childStyle.height, innerHeight, sizes[child.tagName.toLowerCase()]?.[1] || defaultHeight);
          const childHeight = naturalHeight || defaultHeight;
          if (childAbs) {
            makeElement(child, element, innerX, innerY, innerWidth, innerHeight, style);
          } else {
            makeElement(child, element, cursorX, cursorY, horizontal ? innerWidth : childWidth, childHeight, style);
            if (horizontal) cursorX += childWidth + gap;
            else cursorY += childHeight + gap;
          }
        }
      }
      return { width: w, height: h };
    }

    const result = makeElement(root, stage, 0, 0, width, height, rootStyle);
    return { width, height, count: nodeCount, children: result.visibleCount || 0 };
  }

  function fitStage() {
    const stage = get("preview-stage");
    const wrap = get("stage-wrap");
    const scroll = stage?.closest(".preview-scroll");
    if (!stage || !wrap || !scroll) return;
    const scrollStyle = window.getComputedStyle(scroll);
    const horizontalPadding = parseFloat(scrollStyle.paddingLeft) + parseFloat(scrollStyle.paddingRight);
    const availableWidth = Math.max(0, scroll.clientWidth - horizontalPadding - 2);
    const scale = Math.min(1, Math.max(0.1, availableWidth / stageSize.width));
    stage.style.transform = `scale(${scale})`;
    wrap.style.width = `${stageSize.width * scale}px`;
    wrap.style.height = `${stageSize.height * scale}px`;
    get("preview-size").textContent = `${stageSize.width} × ${stageSize.height}`;
  }

  function scheduleFitStage() {
    requestAnimationFrame(fitStage);
  }

  function render() {
    const status = get("preview-status");
    try {
      const result = renderDocument(get("zml-editor").value, get("zss-editor").value, get("preview-stage"));
      status.classList.remove("error");
      status.innerHTML = `<span class="status-dot"></span> Vista generada · ${result.count} nodos · ${result.width} × ${result.height}`;
      fitStage();
    } catch (error) {
      get("preview-stage").replaceChildren();
      get("preview-stage").style.background = "#fff4eb";
      status.classList.add("error");
      status.innerHTML = `<span class="status-dot"></span> ${escapeText(error.message)}`;
      fitStage();
    }
  }

  function escapeText(text) {
    return String(text).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function initialize() {
    if (!initialized) {
      initialized = true;
      get("render-playground").addEventListener("click", render);
      get("reset-playground").addEventListener("click", () => {
        get("zml-editor").value = starterZml;
        get("zss-editor").value = starterZss;
        render();
      });
      window.addEventListener("resize", scheduleFitStage);
      const previewScroll = get("preview-stage").closest(".preview-scroll");
      if ("ResizeObserver" in window && previewScroll) {
        new ResizeObserver(scheduleFitStage).observe(previewScroll);
      }
      for (const id of ["zml-editor", "zss-editor"]) get(id).addEventListener("keydown", (event) => {
        if (event.key === "Tab") {
          event.preventDefault();
          const area = event.currentTarget;
          const start = area.selectionStart;
          area.setRangeText("  ", start, area.selectionEnd, "end");
        }
      });
    }
    if (!get("zml-editor").value) {
      get("zml-editor").value = starterZml;
      get("zss-editor").value = starterZss;
      render();
    } else scheduleFitStage();
  }

  window.IUGraphicPlayground = { initialize };
})();
