(() => {
  "use strict";

  const pages = [
    { group: "Empieza aquí", title: "Documentación", path: "README.md", icon: "home" },
    { group: "Empieza aquí", title: "Introducción y arquitectura", path: "guia/introduccion.md", icon: "guide" },
    { group: "Empieza aquí", title: "Instalación y primera pantalla", path: "guia/instalacion.md", icon: "install" },
    { group: "Guías", title: "Sintaxis y árbol ZML", path: "guia/zml.md", icon: "code" },
    { group: "Guías", title: "Solución de problemas", path: "guia/diagnostico.md", icon: "diagnostic" },
    { group: "Referencia", title: "ZSS: selectores y propiedades", path: "referencia/zss.md", icon: "reference" },
    { group: "Referencia", title: "Layouts y unidades", path: "referencia/layouts.md", icon: "layout" },
    { group: "Referencia", title: "Etiquetas y widgets", path: "referencia/componentes.md", icon: "components" },
    { group: "Referencia", title: "API, eventos y callbacks", path: "referencia/api.md", icon: "api" },
    { group: "Tutoriales", title: "Inventario de Minecraft", path: "tutoriales/inventario.md", icon: "tutorial" },
    { group: "Prueba", title: "Laboratorio ZML / ZSS", path: "laboratorio", icon: "lab" }
  ];

  const nav = document.getElementById("nav-groups");
  const article = document.getElementById("article");
  const pageNav = document.getElementById("page-nav");
  const breadcrumbs = document.getElementById("crumb-current");
  const lab = document.getElementById("laboratorio");
  const search = document.getElementById("page-search");
  const menuToggle = document.getElementById("menu-toggle");
  let activePath = "README.md";
  let loadSequence = 0;
  let searchSequence = 0;
  let searchResults = null;
  let currentSearchPromise = Promise.resolve([]);
  const cache = new Map();

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function navIcon(name) {
    const icons = {
      home: "<path d=\"M3 11l9-7 9 7M5 10v10h5v-6h6v6h3V10\"/>",
      guide: "<path d=\"M4 5h6a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H4Z M20 5h-4a3 3 0 0 0-3 3v11a3 3 0 0 1 3-3h4Z\"/>",
      install: "<path d=\"M12 3v12M7 10l5 5 5-5M5 21h14\"/>",
      code: "<path d=\"m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14\"/>",
      diagnostic: "<path d=\"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 8v5M12 16v.5\"/>",
      reference: "<path d=\"M5 3h14v18H5ZM8 7h8M8 11h8M8 15h5\"/>",
      layout: "<rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M9 4v16M9 10h12\"/>",
      components: "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>",
      api: "<path d=\"M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16\"/>",
      tutorial: "<path d=\"M3 6h18v12H3ZM7 10h10M7 14h6\"/>",
      lab: "<path d=\"M9 3h6M10 3v5l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8\"/>"
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.reference}</svg>`;
  }

  function safeLink(raw, currentPath) {
    const target = raw.trim();
    if (/^https?:\/\//i.test(target)) return target;
    if (target.startsWith("#")) return target;
    if (/^site\/index\.html#laboratorio$/i.test(target)) return "#laboratorio";
    if (!/^[\w./-]+\.md(?:#[\w-]+)?$/i.test(target)) return null;
    const hashAt = target.indexOf("#");
    const pathPart = hashAt === -1 ? target : target.slice(0, hashAt);
    const fragment = hashAt === -1 ? "" : target.slice(hashAt);
    const from = currentPath.split("/");
    from.pop();
    for (const segment of pathPart.split("/")) {
      if (!segment || segment === ".") continue;
      if (segment === "..") {
        if (!from.length) return null;
        from.pop();
      } else from.push(segment);
    }
    return `#page=${encodeURIComponent(from.join("/"))}${fragment}`;
  }

  function inline(text, currentPath) {
    const pattern = /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
    let output = "";
    let lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      output += escapeHtml(text.slice(lastIndex, match.index));
      if (match[1] !== undefined) {
        output += `<code>${escapeHtml(match[1])}</code>`;
      } else if (match[2] !== undefined) {
        const url = safeLink(match[3], currentPath);
        const label = inline(match[2], currentPath);
        if (!url) output += label;
        else {
          const external = /^https?:\/\//i.test(url);
          output += `<a href="${escapeHtml(url)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`;
        }
      } else if (match[4] !== undefined) {
        output += `<strong>${inline(match[4], currentPath)}</strong>`;
      } else {
        output += `<em>${inline(match[5], currentPath)}</em>`;
      }
      lastIndex = match.index + match[0].length;
    }
    return output + escapeHtml(text.slice(lastIndex));
  }

  function renderMarkdown(markdown, currentPath) {
    const lines = markdown.replace(/\r\n/g, "\n").split("\n");
    const output = [];
    let i = 0;
    let inCode = false;
    let codeLines = [];
    let listType = "";
    let inTable = false;
    const closeList = () => {
      if (listType) output.push(`</${listType}>`);
      listType = "";
    };
    const closeTable = () => {
      if (inTable) output.push("</tbody></table>");
      inTable = false;
    };
    while (i < lines.length) {
      const line = lines[i];
      if (line.trim().startsWith("```")) {
        closeList();
        closeTable();
        if (!inCode) {
          inCode = true;
          codeLines = [];
        } else {
          output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
          inCode = false;
        }
        i++;
        continue;
      }
      if (inCode) {
        codeLines.push(line);
        i++;
        continue;
      }
      const tableLine = line.trim().startsWith("|");
      if (tableLine) {
        closeList();
        const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
        const separator = cells.every((cell) => /^:?-{3,}:?$/.test(cell));
        if (separator) {
          i++;
          continue;
        }
        if (!inTable) {
          output.push("<table>");
          output.push(`<thead><tr>${cells.map((cell) => `<th>${inline(cell, currentPath)}</th>`).join("")}</tr></thead><tbody>`);
          inTable = true;
        } else {
          output.push(`<tr>${cells.map((cell) => `<td>${inline(cell, currentPath)}</td>`).join("")}</tr>`);
        }
        i++;
        continue;
      }
      closeTable();
      if (!line.trim()) {
        closeList();
        i++;
        continue;
      }
      const heading = line.match(/^(#{1,4})\s+(.+)$/);
      if (heading) {
        closeList();
        const level = heading[1].length;
        output.push(`<h${level}>${inline(heading[2], currentPath)}</h${level}>`);
        i++;
        continue;
      }
      if (/^\s*([-*_])\s*\1\s*\1+\s*$/.test(line)) {
        closeList();
        output.push("<hr>");
        i++;
        continue;
      }
      const quote = line.match(/^\s*>\s?(.*)$/);
      if (quote) {
        closeList();
        output.push(`<blockquote><p>${inline(quote[1], currentPath)}</p></blockquote>`);
        i++;
        continue;
      }
      const list = line.match(/^\s*(?:([-*+])|(\d+)\.)\s+(.+)$/);
      if (list) {
        const type = list[2] ? "ol" : "ul";
        if (listType !== type) {
          closeList();
          output.push(`<${type}>`);
          listType = type;
        }
        output.push(`<li>${inline(list[3], currentPath)}</li>`);
        i++;
        continue;
      }
      closeList();
      const paragraph = [line.trim()];
      i++;
      while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\s*([-*+])\s+|\s*\d+\.\s+|\s*>|\s*\|)/.test(lines[i])) {
        paragraph.push(lines[i].trim());
        i++;
      }
      output.push(`<p>${inline(paragraph.join(" "), currentPath)}</p>`);
    }
    closeList();
    closeTable();
    if (inCode) output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    return output.join("\n");
  }

  function routePath() {
    const params = new URLSearchParams(location.hash.replace(/^#/, ""));
    if (params.get("page") === "laboratorio" || location.hash === "#laboratorio") return "laboratorio";
    return params.get("page") || "README.md";
  }

  async function loadMarkdown(path) {
    if (cache.has(path)) return cache.get(path);
    const request = (async () => {
      const response = await fetch(`../${path}`);
      if (!response.ok) throw new Error(`No se pudo leer Docs/${path} (${response.status}).`);
      return response.text();
    })();
    cache.set(path, request);
    try {
      const markdown = await request;
      cache.set(path, markdown);
      return markdown;
    } catch (error) {
      cache.delete(path);
      throw error;
    }
  }

  function normalizeSearch(value) {
    return value.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es")
      .replace(/\s+/g, " ")
      .trim();
  }

  function searchableText(markdown) {
    return markdown
      .replace(/^```[^\n]*\n/gm, " ")
      .replace(/```/g, " ")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
      .replace(/[#>*_`|]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function makeSnippet(text, terms, query) {
    const normalized = normalizeSearch(text);
    const phraseIndex = normalized.indexOf(query);
    const offsets = phraseIndex >= 0
      ? [phraseIndex]
      : terms.filter((term) => term.length > 2).map((term) => normalized.indexOf(term)).filter((index) => index >= 0);
    if (!offsets.length) return "Coincidencia en el título o la sección.";
    const start = Math.max(0, Math.min(...offsets) - 48);
    const end = Math.min(text.length, start + 142);
    return `${start ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
  }

  function showSearchStatus(message) {
    nav.replaceChildren();
    const status = document.createElement("p");
    status.className = "nav-empty";
    status.setAttribute("role", "status");
    status.textContent = message;
    nav.append(status);
  }

  function renderSearchResults(results, query) {
    nav.replaceChildren();
    const section = document.createElement("section");
    section.className = "nav-group search-results";
    section.setAttribute("aria-label", "Resultados de búsqueda");
    const heading = document.createElement("h2");
    heading.className = "nav-group-title";
    heading.textContent = `Resultados (${results.length})`;
    section.append(heading);

    if (!results.length) {
      const empty = document.createElement("p");
      empty.className = "nav-empty";
      empty.textContent = `No hay coincidencias para «${query}».`;
      section.append(empty);
      nav.append(section);
      return;
    }

    for (const result of results) {
      const link = document.createElement("a");
      link.className = "nav-link search-result";
      link.href = `#page=${encodeURIComponent(result.page.path)}`;
      link.dataset.path = result.page.path;
      if (result.page.path === activePath) link.setAttribute("aria-current", "page");

      const group = document.createElement("span");
      group.className = "search-result-group";
      group.textContent = result.page.group;
      const title = document.createElement("strong");
      title.className = "search-result-title";
      title.textContent = result.page.title;
      const terms = document.createElement("span");
      terms.className = "search-result-terms";
      terms.textContent = `Coincide: ${result.terms.join(" · ")}`;
      const snippet = document.createElement("span");
      snippet.className = "search-result-snippet";
      snippet.textContent = result.snippet;
      link.setAttribute("aria-label", `${result.page.title}. ${terms.textContent}. ${result.snippet}`);
      link.append(group, title, terms, snippet);
      section.append(link);
    }
    nav.append(section);
  }

  async function searchDocumentation(value) {
    const requestId = ++searchSequence;
    const query = value.trim();
    if (!query) {
      searchResults = null;
      buildNavigation();
      return [];
    }

    const normalizedQuery = normalizeSearch(query);
    if (!normalizedQuery) {
      searchResults = [];
      renderSearchResults([], query);
      return [];
    }

    const terms = normalizedQuery.split(" ").filter(Boolean);
    const documents = pages.filter((page) => page.path !== "laboratorio");
    searchResults = null;
    showSearchStatus(`Buscando en ${documents.length} páginas…`);
    try {
      const loaded = await Promise.all(documents.map(async (page) => ({
        page,
        markdown: await loadMarkdown(page.path)
      })));
      if (requestId !== searchSequence) return [];

      const results = [];
      for (const document of loaded) {
        const body = searchableText(document.markdown);
        const normalized = normalizeSearch(`${document.page.title} ${document.page.group} ${body}`);
        const matchedTerms = terms.filter((term) => normalized.includes(term));
        if (matchedTerms.length === terms.length) {
          results.push({
            page: document.page,
            terms: matchedTerms,
            snippet: makeSnippet(body, matchedTerms, normalizedQuery)
          });
        }
      }
      searchResults = results;
      renderSearchResults(results, query);
      return results;
    } catch {
      if (requestId !== searchSequence) return [];
      searchResults = [];
      showSearchStatus("No se pudo buscar en las guías. Comprueba la publicación de Pages y vuelve a intentarlo.");
      return [];
    }
  }

  function refreshNavigation() {
    const query = search.value.trim();
    if (!query) {
      buildNavigation();
    } else if (searchResults === null) {
      showSearchStatus(`Buscando en ${pages.filter((page) => page.path !== "laboratorio").length} páginas…`);
    } else {
      renderSearchResults(searchResults, query);
    }
  }

  function buildNavigation() {
    nav.textContent = "";
    const groups = new Map();
    pages.forEach((page) => {
      if (!groups.has(page.group)) groups.set(page.group, []);
      groups.get(page.group).push(page);
    });
    for (const [group, items] of groups) {
      const section = document.createElement("section");
      section.className = "nav-group";
      const title = document.createElement("h2");
      title.className = "nav-group-title";
      title.textContent = group;
      section.append(title);
      for (const page of items) {
        const link = document.createElement("a");
        link.className = "nav-link";
        link.href = page.path === "laboratorio" ? "#laboratorio" : `#page=${encodeURIComponent(page.path)}`;
        link.dataset.path = page.path;
        if (page.path === activePath) link.setAttribute("aria-current", "page");
        link.innerHTML = `<span class="nav-icon" aria-hidden="true">${navIcon(page.icon)}</span><span>${escapeHtml(page.title)}</span>`;
        section.append(link);
      }
      nav.append(section);
    }
  }

  async function loadPage(path) {
    const requestId = ++loadSequence;
    let selected = pages.find((candidate) => candidate.path === path);
    if (!selected) {
      path = "README.md";
      selected = pages[0];
    }
    activePath = path;
    lab.hidden = path !== "laboratorio";
    article.hidden = path === "laboratorio";
    pageNav.hidden = path === "laboratorio";
    document.querySelector(".article-rail").hidden = path === "laboratorio";
    document.querySelector(".breadcrumbs").hidden = path === "laboratorio";
    refreshNavigation();
    document.body.classList.remove("nav-open");
    menuToggle.setAttribute("aria-expanded", "false");
    if (path === "laboratorio") {
      breadcrumbs.textContent = "Laboratorio";
      document.title = "Laboratorio ZML / ZSS · IUGraphic";
      if (window.IUGraphicPlayground) window.IUGraphicPlayground.initialize();
      return;
    }
    breadcrumbs.textContent = selected.title;
    document.title = `${selected.title} · IUGraphic GX1`;
    article.innerHTML = '<div class="loading-state"><span class="loader"></span> Cargando guía…</div>';
    try {
      const markdown = await loadMarkdown(path);
      if (requestId !== loadSequence) return;
      article.innerHTML = renderMarkdown(markdown, path);
      article.insertAdjacentHTML("beforeend", `<p class="source-link"><a href="../${escapeHtml(path)}">Abrir el Markdown de esta página</a></p>`);
      const index = pages.filter((entry) => entry.path !== "laboratorio").findIndex((entry) => entry.path === path);
      const docs = pages.filter((entry) => entry.path !== "laboratorio");
      const previous = docs[index - 1];
      const next = docs[index + 1];
      pageNav.innerHTML = `${previous ? `<a href="#page=${encodeURIComponent(previous.path)}"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M10 7l-5 5 5 5"/></svg> ANTERIOR</span><strong>${escapeHtml(previous.title)}</strong></a>` : "<span></span>"}${next ? `<a href="#page=${encodeURIComponent(next.path)}"><span>SIGUIENTE <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"/></svg></span><strong>${escapeHtml(next.title)}</strong></a>` : ""}`;
    } catch (error) {
      if (requestId !== loadSequence) return;
      article.innerHTML = `<div class="error-card"><strong>No se pudo cargar esta guía.</strong><p>${escapeHtml(error.message)} Comprueba la publicación de Pages; para desarrollo local, sirve la raíz del proyecto y vuelve a cargar.</p></div>`;
      pageNav.innerHTML = "";
    }
  }

  search.addEventListener("input", () => {
    currentSearchPromise = searchDocumentation(search.value);
  });
  search.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (!search.value.trim()) {
        nav.querySelector(".nav-link")?.click();
        return;
      }
      const query = normalizeSearch(search.value);
      currentSearchPromise.then((results) => {
        if (query !== normalizeSearch(search.value) || !results.length) return;
        nav.querySelector(".search-result")?.click();
      });
    }
  });
  menuToggle.addEventListener("click", () => {
    const open = !document.body.classList.contains("nav-open");
    document.body.classList.toggle("nav-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", (event) => {
    if (event.target.closest(".nav-link")) document.body.classList.remove("nav-open");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      event.preventDefault();
      search.focus();
    }
    if (event.key === "Escape") document.body.classList.remove("nav-open");
  });
  window.addEventListener("hashchange", () => loadPage(routePath()));
  buildNavigation();
  loadPage(routePath());
})();
