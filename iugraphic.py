from __future__ import annotations

import math
from pathlib import Path
import re
import time
import xml.etree.ElementTree as ET
import pygame


__version__ = "GX1"
__brand__ = "ZGX"
__product__ = "IUGraphic"

TEXT_TAGS: dict[str, tuple[int, bool]] = {
    "h1": (32, True),
    "h2": (26, True),
    "h3": (22, True),
    "h4": (19, True),
    "h5": (17, True),
    "h6": (15, True),
    "p": (15, False),
    "label": (14, False),
}

WIDGET_DEFAULTS: dict[str, tuple[int, int]] = {
    "button": (120, 36),
    "input": (180, 36),
    "progress": (180, 16),
    "slider": (180, 24),
}


def parse_px(raw: str | None, default: int = 14) -> int:
    if raw is None:
        return default
    s = str(raw).strip().lower()
    if s.endswith("px"):
        s = s[:-2].strip()
    try:
        return int(round(float(s)))
    except (ValueError, OverflowError):
        return default


def parse_px_or_pct(raw: str | None, total: int, default: int) -> int:
    if raw is None:
        return default
    s = str(raw).strip().lower()
    if not s:
        return default
    if s.endswith("%"):
        try:
            return max(0, int(round(total * (float(s[:-1]) / 100.0))))
        except (ValueError, OverflowError):
            return default
    if s.endswith("px"):
        s = s[:-2].strip()
    try:
        return max(0, int(round(float(s))))
    except (ValueError, OverflowError):
        return default


def parse_coord(raw: str | None, total: int, default: int = 0) -> int:
    if raw is None:
        return default
    s = str(raw).strip().lower()
    if not s:
        return default
    if s.endswith("%"):
        try:
            return int(round(total * (float(s[:-1]) / 100.0)))
        except (ValueError, OverflowError):
            return default
    if s.endswith("px"):
        s = s[:-2].strip()
    try:
        return int(round(float(s)))
    except (ValueError, OverflowError):
        return default


def parse_color(val: str) -> tuple[int, int, int, int]:
    val = val.strip().strip("'\"")
    if val.startswith("#"):
        h = val[1:]
        try:
            if len(h) == 3:
                return tuple(int(c * 2, 16) for c in h) + (255,)
            if len(h) == 6:
                return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4)) + (255,)
            if len(h) == 8:
                return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4, 6))
        except ValueError:
            pass
    return (243, 244, 246, 255)


def _clean_text(txt: str) -> str:
    return re.sub(r"\s+", " ", txt or "").strip()


def parse_zss(source: str):
    vars_map: dict[str, str] = {}
    for m in re.finditer(r"\$([a-zA-Z0-9_-]+)\s*:\s*([^;]+);", source):
        vars_map[f"${m.group(1)}"] = m.group(2).strip()

    def subst(v: str) -> str:
        out = v.strip()
        for k, r in vars_map.items():
            out = out.replace(k, r)
        return out.strip()

    animations: dict[str, list[tuple[float, dict[str, str]]]] = {}
    for anim_m in re.finditer(r"@anim\s+([a-zA-Z0-9_-]+)\s*\{([\s\S]*?)\}", source):
        name = anim_m.group(1)
        body = anim_m.group(2)
        kfs: list[tuple[float, dict[str, str]]] = []
        for kf in re.finditer(r"(\d+)%\s*\{([^}]*)\}", body):
            pct = max(0.0, min(1.0, float(kf.group(1)) / 100.0))
            props: dict[str, str] = {}
            for decl in kf.group(2).split(";"):
                if ":" in decl:
                    pk, pv = decl.split(":", 1)
                    props[pk.strip()] = subst(pv)
            kfs.append((pct, props))
        kfs.sort(key=lambda item: item[0])
        animations[name] = kfs

    cleaned = re.sub(r"/\*[\s\S]*?\*/", "", source)
    cleaned = re.sub(r"@anim\s+[a-zA-Z0-9_-]+\s*\{[\s\S]*?\}", "", cleaned)
    cleaned = re.sub(r"\$[a-zA-Z0-9_-]+\s*:\s*[^;]+;", "", cleaned)

    rules: list[tuple[str, dict[str, str]]] = []
    for block in re.finditer(r"([^{]+)\{([^}]*)\}", cleaned):
        selectors = [s.strip() for s in block.group(1).split(",") if s.strip()]
        props: dict[str, str] = {}
        for decl in block.group(2).split(";"):
            if ":" not in decl:
                continue
            pk, pv = decl.split(":", 1)
            props[pk.strip()] = subst(pv)
        for sel in selectors:
            rules.append((sel, props))

    return rules, animations


class Node:
    def __init__(self, tag: str, attrs: dict, inner_xml: str = "", parent: Node | None = None):
        self.tag = tag
        self.id = attrs.get("id", "")
        self.classes = [c for c in attrs.get("class", "").split() if c]
        self.preset_name = attrs.get("preset", "").strip()
        self.attrs = attrs
        self.inner_xml = inner_xml
        self.parent = parent
        self.children: list[Node] = []
        self.rect = pygame.Rect(0, 0, 0, 0)
        self.style: dict[str, str] = {}
        self.state = "normal"
        self.focused = False
        self.value = attrs.get("value", "")
        self.count = attrs.get("count", "")
        self.scroll_y = 0
        self.content_h = 0
        self._surface: pygame.Surface | None = None
        self._cache_key = None
        self._anim_start = time.monotonic()

    def invalidate(self):
        self._surface = None
        self._cache_key = None

    def matches(self, selector: str, pseudo: str | None) -> bool:
        if pseudo == "focus" and not self.focused:
            return False
        if pseudo in ("hover", "active") and self.state != pseudo:
            return False
        if selector.startswith("#"):
            return self.id == selector[1:]
        if selector.startswith("."):
            return selector[1:] in self.classes
        return self.tag == selector


class IUGraphicEngine:
    def __init__(self, width: int, height: int):
        self.version = __version__
        self.brand = __brand__
        self.product = __product__
        self.width = width
        self.height = height
        self.rules: list[tuple[str, dict[str, str]]] = []
        self.animations: dict[str, list[tuple[float, dict[str, str]]]] = {}
        self.presets: dict[str, dict[str, str]] = {}
        self.root: Node | None = None
        self.fonts: dict[tuple, pygame.font.Font] = {}
        self.images: dict[str, pygame.Surface] = {}
        self.callbacks: dict[tuple[str, str], callable] = {}
        self.canvas_handlers: dict[str, callable] = {}
        self.focused_node: Node | None = None
        self.dragging_slider: Node | None = None
        self._loaded_zml_path: Path | None = None
        self._watched_mtimes: dict[Path, float] = {}

    def get_font(self, family: str, size: int, bold: bool = False, italic: bool = False) -> pygame.font.Font:
        size = max(8, int(size))
        key = (family, size, bold, italic)
        if key not in self.fonts:
            p = Path(family)
            if p.suffix.lower() in (".ttf", ".otf") and p.exists():
                self.fonts[key] = pygame.font.Font(str(p), size)
            else:
                fam_arg = None if family in ("", "default", "sans") else family
                self.fonts[key] = pygame.font.SysFont(fam_arg, size, bold=bold, italic=italic)
        return self.fonts[key]

    def get_image(self, src: str) -> pygame.Surface | None:
        p = Path(src)
        if self._loaded_zml_path and not p.is_absolute():
            p = (self._loaded_zml_path.parent / p).resolve()
        key = str(p)
        if key not in self.images and p.exists():
            try:
                loaded = pygame.image.load(key)
                self.images[key] = loaded.convert_alpha() if pygame.display.get_surface() else loaded.copy()
            except (OSError, pygame.error):
                return None
        return self.images.get(key)

    def set_image(self, node_id: str, src: str | None):
        """Set or clear an image node's source and invalidate its rendered surface."""
        node = self.find_by_id(node_id)
        if node and node.tag == "image":
            if src:
                node.attrs["src"] = src
            else:
                node.attrs.pop("src", None)
            node.invalidate()

    def on(self, node_id: str, event_name: str, fn):
        self.callbacks[(node_id, event_name)] = fn

    def on_canvas(self, node_id: str, fn):
        self.canvas_handlers[node_id] = fn

    def find_by_id(self, node_id: str, node: Node | None = None) -> Node | None:
        if node is None:
            node = self.root
        if not node:
            return None
        if node.id == node_id:
            return node
        for ch in node.children:
            found = self.find_by_id(node_id, ch)
            if found:
                return found
        return None

    def set_text(self, node_id: str, text: str):
        node = self.find_by_id(node_id)
        if node:
            node.attrs["text"] = text
            node.inner_xml = text
            node.invalidate()

    def set_value(self, node_id: str, value: str | float | int):
        node = self.find_by_id(node_id)
        if node:
            node.value = str(value)
            node.invalidate()

    def set_count(self, node_id: str, count: str | int):
        node = self.find_by_id(node_id)
        if node:
            node.count = str(count) if count is not None else ""
            node.invalidate()

    def load_file(self, zml_path: str | Path):
        path = Path(zml_path).resolve()
        self._loaded_zml_path = path
        self._watched_mtimes = {path: path.stat().st_mtime}
        self.load(path.read_text(encoding="utf-8"), base_dir=path.parent)

    def reload_if_changed(self) -> bool:
        if not self._watched_mtimes or not self._loaded_zml_path:
            return False
        changed = False
        for p, prev_mt in list(self._watched_mtimes.items()):
            if p.exists() and p.stat().st_mtime != prev_mt:
                changed = True
                break
        if changed:
            self.load_file(self._loaded_zml_path)
            return True
        return False

    def load(self, zml_text: str, base_dir: Path | None = None):
        base_dir = base_dir or Path.cwd()
        self.rules = []
        self.animations = {}
        self.presets = {}
        self.focused_node = None
        self.dragging_slider = None

        elem = ET.fromstring(zml_text.strip())
        visual_children: list[ET.Element] = []

        for child in elem:
            if child.tag == "style" and "src" in child.attrib:
                zss_file = (base_dir / child.attrib["src"]).resolve()
                if zss_file.exists():
                    self._watched_mtimes[zss_file] = zss_file.stat().st_mtime
                    r, a = parse_zss(zss_file.read_text(encoding="utf-8"))
                    self.rules.extend(r)
                    self.animations.update(a)
            elif child.tag == "presets":
                for p_el in child:
                    if p_el.tag == "preset" and "name" in p_el.attrib:
                        self.presets[p_el.attrib["name"].strip()] = {
                            k: v for k, v in p_el.attrib.items() if k != "name"
                        }
            elif child.tag == "preset" and "name" in child.attrib:
                self.presets[child.attrib["name"].strip()] = {
                    k: v for k, v in child.attrib.items() if k != "name"
                }
            else:
                visual_children.append(child)

        self.root = self._build_tree(elem, None, visual_children_override=visual_children)
        self.resolve_styles()
        self.layout()

    def _extract_inner_xml(self, elem: ET.Element) -> str:
        parts: list[str] = []
        if elem.text:
            parts.append(elem.text)
        for ch in elem:
            parts.append(ET.tostring(ch, encoding="unicode"))
        return "".join(parts).strip()

    def _build_tree(self, elem: ET.Element, parent: Node | None, visual_children_override=None) -> Node:
        inner = self._extract_inner_xml(elem)
        node = Node(elem.tag, dict(elem.attrib), inner_xml=inner, parent=parent)
        src_children = visual_children_override if visual_children_override is not None else list(elem)
        for ch in src_children:
            node.children.append(self._build_tree(ch, node))
        return node

    def _spec(self, sel: str) -> int:
        if sel.startswith("#"):
            return 3
        if sel.startswith("."):
            return 2
        return 1

    def resolve_styles(self, node: Node | None = None):
        if node is None:
            node = self.root
        if not node:
            return

        merged: dict[str, str] = {}
        if node.tag in TEXT_TAGS:
            f_sz, f_bd = TEXT_TAGS[node.tag]
            merged["font-size"] = str(f_sz)
            merged["font-bold"] = "true" if f_bd else "false"
        if node.tag == "button":
            merged.setdefault("text-align", "center")

        if node.preset_name and node.preset_name in self.presets:
            merged.update(self.presets[node.preset_name])

        matched: list[tuple[int, dict[str, str]]] = []
        for sel, props in self.rules:
            base_sel, pseudo = (sel.split(":", 1) + [None])[:2]
            if node.matches(base_sel, pseudo):
                matched.append((self._spec(base_sel) + (1 if pseudo else 0), props))
        matched.sort(key=lambda item: item[0])
        for _, props in matched:
            merged.update(props)

        for attr_key in ("x", "y", "width", "height", "align-self", "cols", "rows", "cell-width", "cell-height", "gap"):
            if attr_key in node.attrs and attr_key not in merged:
                merged[attr_key] = node.attrs[attr_key]

        if "x" in merged or "y" in merged:
            merged.setdefault("position", "absolute")

        node.style = merged
        node.invalidate()
        for ch in node.children:
            self.resolve_styles(ch)

    def _pad(self, val: str | None) -> tuple[int, int, int, int]:
        if not val:
            return (0, 0, 0, 0)
        parts = [parse_coord(x, 10000, 0) for x in val.split()]
        if len(parts) == 1:
            return (parts[0],) * 4
        if len(parts) == 2:
            return (parts[0], parts[1], parts[0], parts[1])
        if len(parts) == 4:
            return (parts[0], parts[1], parts[2], parts[3])
        return (0, 0, 0, 0)

    def _is_grid(self, node: Node) -> bool:
        return (
            node.tag == "grid"
            or node.style.get("display") == "grid"
            or node.style.get("layout") == "grid"
        )

    def _is_absolute(self, node: Node) -> bool:
        return node.style.get("position") == "absolute" or ("x" in node.style or "y" in node.style)

    def _compute_size(self, node: Node, box: pygame.Rect) -> tuple[int, int]:
        st = node.style
        if "width" in st:
            w = parse_px_or_pct(st.get("width"), box.w, box.w)
        elif node.tag in WIDGET_DEFAULTS:
            w = WIDGET_DEFAULTS[node.tag][0]
        else:
            w = box.w

        if "height" in st:
            h = parse_px_or_pct(st.get("height"), box.h, box.h)
        elif node.tag in TEXT_TAGS:
            f_sz = parse_px(st.get("font-size"), TEXT_TAGS[node.tag][0])
            top, _, bottom, _ = self._pad(st.get("padding"))
            h = max(f_sz + 6, f_sz + 4) + top + bottom
        elif node.tag in WIDGET_DEFAULTS:
            h = WIDGET_DEFAULTS[node.tag][1]
        else:
            h = box.h

        return max(1, w), max(1, h)

    def _apply_align_self(self, node: Node, box: pygame.Rect):
        align = node.style.get("align-self", "").strip().lower()
        if align in ("center", "center-x", "hcenter"):
            node.rect.x = box.x + (box.w - node.rect.w) // 2
        elif align == "right" or align == "end":
            node.rect.x = box.right - node.rect.w

        if align in ("center", "center-y", "vcenter"):
            node.rect.y = box.y + (box.h - node.rect.h) // 2
        elif align == "bottom":
            node.rect.y = box.bottom - node.rect.h

    def layout(self, node: Node | None = None, box: pygame.Rect | None = None):
        if node is None:
            node = self.root
            box = pygame.Rect(0, 0, self.width, self.height)
        if not node:
            return

        if node.tag == "zml":
            node.rect = pygame.Rect(0, 0, self.width, self.height)
            for ch in node.children:
                self.layout(ch, node.rect.copy())
            return

        w, h = self._compute_size(node, box)
        if self._is_absolute(node) and node.parent is not None:
            px = parse_coord(node.style.get("x") or node.style.get("left"), box.w, 0)
            py = parse_coord(node.style.get("y") or node.style.get("top"), box.h, 0)
            node.rect = pygame.Rect(box.x + px, box.y + py, w, h)
        else:
            node.rect = pygame.Rect(box.x, box.y, w, h)

        top, right, bottom, left = self._pad(node.style.get("padding"))
        inner_x = node.rect.x + left
        inner_y = node.rect.y + top - node.scroll_y
        iw = max(1, node.rect.w - left - right)
        ih = max(1, node.rect.h - top - bottom)

        gap = parse_coord(node.style.get("gap"), max(iw, ih), 0)
        col_gap = parse_coord(node.style.get("col-gap"), iw, gap)
        row_gap = parse_coord(node.style.get("row-gap"), ih, gap)

        flow_children = [ch for ch in node.children if not (self._is_absolute(ch) and ch.parent is not None)]
        abs_children = [ch for ch in node.children if (self._is_absolute(ch) and ch.parent is not None)]

        total_span = 0

        if self._is_grid(node):
            n_items = len(flow_children)
            cols_raw = node.style.get("cols")
            rows_raw = node.style.get("rows")

            if cols_raw:
                cols = max(1, int(float(cols_raw)))
                rows = max(1, int(float(rows_raw))) if rows_raw else max(1, math.ceil(n_items / cols))
            elif rows_raw:
                rows = max(1, int(float(rows_raw)))
                cols = max(1, math.ceil(n_items / rows))
            else:
                cols = max(1, math.ceil(math.sqrt(max(1, n_items))))
                rows = max(1, math.ceil(n_items / cols))

            raw_cw = node.style.get("cell-width")
            raw_ch = node.style.get("cell-height")
            auto_cw = max(1, (iw - col_gap * max(0, cols - 1)) // cols)
            auto_ch = max(1, (ih - row_gap * max(0, rows - 1)) // rows) if "height" in node.style else auto_cw

            cell_w = parse_px_or_pct(raw_cw, iw, auto_cw)
            cell_h = parse_px_or_pct(raw_ch, ih, auto_ch)

            if raw_cw and not raw_ch and "height" not in node.style:
                cell_h = cell_w
            elif raw_ch and not raw_cw and "width" not in node.style:
                cell_w = cell_h

            for idx, ch in enumerate(flow_children):
                r_idx = idx // cols
                c_idx = idx % cols
                cx = inner_x + c_idx * (cell_w + col_gap)
                cy = inner_y + r_idx * (cell_h + row_gap)
                self.layout(ch, pygame.Rect(cx, cy, cell_w, cell_h))

            total_span = rows * cell_h + row_gap * max(0, rows - 1)
            if "height" not in node.style:
                node.rect.h = total_span + top + bottom
            if "width" not in node.style:
                node.rect.w = cols * cell_w + col_gap * max(0, cols - 1) + left + right
        else:
            cx, cy = inner_x, inner_y
            for idx, ch in enumerate(flow_children):
                child_box = pygame.Rect(cx, cy, iw, ih)
                if (
                    node.tag == "vstack"
                    and "height" not in ch.style
                    and ch.tag not in TEXT_TAGS
                    and ch.tag not in WIDGET_DEFAULTS
                    and not self._is_grid(ch)
                ):
                    child_box.h = max(1, (ih - row_gap * max(0, len(flow_children) - 1)) // max(1, len(flow_children)))
                self.layout(ch, child_box)
                if node.tag == "hstack":
                    step = ch.rect.w + (col_gap if idx < len(flow_children) - 1 else 0)
                    cx += step
                    total_span += step
                else:
                    step = ch.rect.h + (row_gap if idx < len(flow_children) - 1 else 0)
                    cy += step
                    total_span += step

        self._apply_align_self(node, box)

        abs_box = pygame.Rect(node.rect.x + left, node.rect.y + top, iw, ih)
        for ch in abs_children:
            self.layout(ch, abs_box)

        node.content_h = total_span + top + bottom
        node.invalidate()

    def _eval_anim(self, node: Node, now: float) -> dict:
        anim_spec = node.style.get("anim")
        if not anim_spec:
            return {}
        parts = anim_spec.split()
        name = parts[0]
        dur = float(parts[1].rstrip("s")) if len(parts) > 1 else 1.0
        mode = parts[2] if len(parts) > 2 else "once"
        kfs = self.animations.get(name)
        if not kfs or dur <= 0:
            return {}

        elapsed = now - node._anim_start
        t = (elapsed % dur) / dur if mode in ("infinite", "loop") else min(1.0, elapsed / dur)

        prev_p, prev_props = kfs[0]
        next_p, next_props = kfs[-1]
        for i in range(len(kfs) - 1):
            if kfs[i][0] <= t <= kfs[i + 1][0]:
                prev_p, prev_props = kfs[i]
                next_p, next_props = kfs[i + 1]
                break

        span = max(1e-6, next_p - prev_p)
        local_t = max(0.0, min(1.0, (t - prev_p) / span))
        out: dict = {}

        if "scale" in prev_props and "scale" in next_props:
            s0, s1 = float(prev_props["scale"]), float(next_props["scale"])
            out["scale"] = s0 + (s1 - s0) * local_t

        if "color" in prev_props and "color" in next_props:
            c0, c1 = parse_color(prev_props["color"]), parse_color(next_props["color"])
            out["color"] = tuple(int(c0[i] + (c1[i] - c0[i]) * local_t) for i in range(4))

        return out

    def _draw_borders(self, surf: pygame.Surface, st: dict[str, str]):
        r = surf.get_rect()
        if "border" in st:
            bparts = st["border"].split()
            bw = max(1, parse_px(bparts[0], 1))
            bc = parse_color(bparts[1]) if len(bparts) > 1 else (75, 85, 100, 255)
            pygame.draw.rect(surf, bc, r, bw)

        for side, p1, p2 in (
            ("border-top", (r.left, r.top), (r.right - 1, r.top)),
            ("border-bottom", (r.left, r.bottom - 1), (r.right - 1, r.bottom - 1)),
            ("border-left", (r.left, r.top), (r.left, r.bottom - 1)),
            ("border-right", (r.right - 1, r.top), (r.right - 1, r.bottom - 1)),
        ):
            if side in st:
                parts = st[side].split()
                w = max(1, parse_px(parts[0], 1))
                c = parse_color(parts[1]) if len(parts) > 1 else (255, 255, 255, 255)
                pygame.draw.line(surf, c, p1, p2, w)

        bevel = st.get("bevel", "").strip().lower()
        if bevel == "raised":
            light = (255, 255, 255, 235)
            dark = (85, 85, 85, 235)
            pygame.draw.line(surf, light, (r.left + 1, r.top + 1), (r.right - 2, r.top + 1), 2)
            pygame.draw.line(surf, light, (r.left + 1, r.top + 1), (r.left + 1, r.bottom - 2), 2)
            pygame.draw.line(surf, dark, (r.left + 2, r.bottom - 2), (r.right - 2, r.bottom - 2), 2)
            pygame.draw.line(surf, dark, (r.right - 2, r.top + 2), (r.right - 2, r.bottom - 2), 2)
        elif bevel == "sunken":
            dark = (55, 55, 55, 235)
            light = (255, 255, 255, 235)
            pygame.draw.line(surf, dark, (r.left, r.top), (r.right - 1, r.top), 2)
            pygame.draw.line(surf, dark, (r.left, r.top), (r.left, r.bottom - 1), 2)
            pygame.draw.line(surf, light, (r.left + 1, r.bottom - 2), (r.right - 1, r.bottom - 2), 2)
            pygame.draw.line(surf, light, (r.right - 2, r.top + 1), (r.right - 2, r.bottom - 1), 2)

    def _render_node(self, target: pygame.Surface, node: Node, now: float):
        if node.tag == "zml":
            for ch in node.children:
                self._render_node(target, ch, now)
            return

        st = dict(node.style)
        anim_vals = self._eval_anim(node, now)
        if "color" in anim_vals:
            c = anim_vals["color"]
            st["color"] = f"#{c[0]:02x}{c[1]:02x}{c[2]:02x}"

        display_text = node.value if node.tag == "input" else (node.attrs.get("text") or node.inner_xml)
        key = (
            node.rect.w,
            node.rect.h,
            node.state,
            node.focused,
            node.count,
            node.value if node.tag in ("input", "slider", "progress") else display_text,
            tuple(sorted(st.items())),
            int(now * 2) if node.tag == "input" and node.focused else 0,
        )

        if node._surface is None or node._cache_key != key:
            surf = pygame.Surface((max(1, node.rect.w), max(1, node.rect.h)), pygame.SRCALPHA)
            if "bg" in st:
                surf.fill(parse_color(st["bg"]))

            fsize = parse_px(st.get("font-size"), 14)
            ffamily = st.get("font-family", "default")
            fbold = st.get("font-bold", "false").lower() == "true"
            fitalic = st.get("font-italic", "false").lower() == "true"
            base_col = parse_color(st.get("color", "#f3f4f6"))
            pad_t, pad_r, pad_b, pad_l = self._pad(st.get("padding"))
            align = st.get("text-align", "left").strip().lower()
            valign = st.get("valign", "middle").strip().lower()

            if node.tag == "image":
                img = self.get_image(node.attrs.get("src", ""))
                if img:
                    fit = st.get("image-fit", "fill").strip().lower()
                    target_size = surf.get_size()
                    if fit in ("contain", "cover"):
                        sx = surf.get_width() / max(1, img.get_width())
                        sy = surf.get_height() / max(1, img.get_height())
                        scale = min(sx, sy) if fit == "contain" else max(sx, sy)
                        scaled_size = (max(1, round(img.get_width() * scale)), max(1, round(img.get_height() * scale)))
                        scaled = pygame.transform.smoothscale(img, scaled_size)
                        if fit == "cover":
                            crop = pygame.Rect(0, 0, *target_size)
                            crop.center = scaled.get_rect().center
                            scaled = scaled.subsurface(crop).copy()
                        dest = ((surf.get_width() - scaled.get_width()) // 2, (surf.get_height() - scaled.get_height()) // 2)
                        surf.blit(scaled, dest)
                    else:
                        scaled = pygame.transform.smoothscale(img, target_size)
                        surf.blit(scaled, (0, 0))
            elif node.tag == "progress":
                pct = max(0.0, min(1.0, float(node.value or node.attrs.get("value", "0"))))
                fill_col = parse_color(st.get("accent", "#4ea8de"))
                pygame.draw.rect(surf, fill_col, (0, 0, int(surf.get_width() * pct), surf.get_height()))
            elif node.tag == "slider":
                min_v = float(node.attrs.get("min", "0"))
                max_v = float(node.attrs.get("max", "100"))
                cur_v = float(node.value or min_v)
                ratio = 0.0 if max_v == min_v else max(0.0, min(1.0, (cur_v - min_v) / (max_v - min_v)))
                ty = surf.get_height() // 2
                pygame.draw.line(surf, (80, 88, 102), (10, ty), (max(12, surf.get_width() - 10), ty), 4)
                kx = 10 + int(ratio * max(0, surf.get_width() - 20))
                pygame.draw.circle(surf, parse_color(st.get("accent", "#4ea8de"))[:3], (kx, ty), 8)
            elif node.tag == "input":
                txt = node.value if node.value else node.attrs.get("placeholder", "")
                col = base_col if node.value else (130, 138, 152, 255)
                font = self.get_font(ffamily, fsize, fbold, fitalic)
                ts = font.render(txt, True, col[:3])
                ty = max(0, (surf.get_height() - ts.get_height()) // 2)
                tx = max(6, pad_l)
                surf.blit(ts, (tx, ty))
                if node.focused and (int(now * 2) % 2 == 0):
                    cx = tx + (ts.get_width() if node.value else 0) + 3
                    pygame.draw.line(surf, base_col[:3], (cx, ty), (cx, ty + ts.get_height()), 2)
            elif display_text:
                clean_t = _clean_text(re.sub(r"<[^>]+>", "", display_text))
                font = self.get_font(ffamily, fsize, fbold, fitalic)
                ts = font.render(clean_t, True, base_col[:3])
                if align == "center":
                    tx = max(2, (surf.get_width() - ts.get_width()) // 2)
                elif align == "right":
                    tx = max(2, surf.get_width() - ts.get_width() - max(4, pad_r))
                else:
                    tx = max(4, pad_l)

                if valign == "top":
                    ty = max(2, pad_t)
                elif valign == "bottom":
                    ty = max(2, surf.get_height() - ts.get_height() - max(2, pad_b))
                else:
                    ty = max(2, (surf.get_height() - ts.get_height()) // 2)

                if node.count:
                    ty = max(2, ty - 4)
                surf.blit(ts, (tx, ty))

            if node.count:
                c_font = self.get_font("monospace", max(9, fsize - 2), True, False)
                c_surf = c_font.render(str(node.count), True, (255, 255, 255))
                cx_pos = max(2, surf.get_width() - c_surf.get_width() - 4)
                cy_pos = max(2, surf.get_height() - c_surf.get_height() - 2)
                surf.blit(c_surf, (cx_pos, cy_pos))

            self._draw_borders(surf, st)
            node._surface = surf
            node._cache_key = key

        out_surf = node._surface
        scale = anim_vals.get("scale", 1.0)
        dest_pos = node.rect.topleft
        if abs(scale - 1.0) > 1e-3:
            nw = max(1, int(out_surf.get_width() * scale))
            nh = max(1, int(out_surf.get_height() * scale))
            out_surf = pygame.transform.smoothscale(out_surf, (nw, nh))
            dest_pos = (node.rect.centerx - nw // 2, node.rect.centery - nh // 2)

        prev_clip = target.get_clip()
        target.set_clip(prev_clip.clip(node.rect))
        target.blit(out_surf, dest_pos)

        if node.tag == "canvas" and node.id in self.canvas_handlers:
            self.canvas_handlers[node.id](node, target, node.rect, now)

        for ch in node.children:
            self._render_node(target, ch, now)

        target.set_clip(prev_clip)

    def _update_slider_from_pos(self, node: Node, x: int):
        min_v = float(node.attrs.get("min", "0"))
        max_v = float(node.attrs.get("max", "100"))
        span_x = max(1, node.rect.w - 20)
        ratio = max(0.0, min(1.0, (x - (node.rect.x + 10)) / span_x))
        val = int(round(min_v + ratio * (max_v - min_v)))
        node.value = str(val)
        node.invalidate()
        cb = self.callbacks.get((node.id, "change"))
        if cb:
            cb(node)

    def handle_event(self, event: pygame.event.Event):
        if not self.root:
            return
        if event.type == pygame.MOUSEMOTION:
            if self.dragging_slider:
                self._update_slider_from_pos(self.dragging_slider, event.pos[0])
            self._update_hover(self.root, event.pos)
        elif event.type == pygame.MOUSEWHEEL:
            mx, my = pygame.mouse.get_pos()
            sc = self._find_scroll_at(self.root, (mx, my))
            if sc:
                max_scroll = max(0, sc.content_h - sc.rect.h)
                sc.scroll_y = max(0, min(max_scroll, sc.scroll_y - event.y * 28))
                self.layout()
        elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
            hit = self._hit_test(self.root, event.pos)
            prev_focus = self.focused_node
            self.focused_node = hit if (hit and hit.tag == "input") else None
            if prev_focus and prev_focus is not self.focused_node:
                prev_focus.focused = False
                self.resolve_styles(prev_focus)
            if self.focused_node:
                self.focused_node.focused = True
                self.resolve_styles(self.focused_node)
            if hit:
                hit.state = "active"
                self.resolve_styles(hit)
                if hit.tag == "button":
                    cb = self.callbacks.get((hit.id, "click"))
                    if cb:
                        cb(hit)
                elif hit.tag == "slider":
                    self.dragging_slider = hit
                    self._update_slider_from_pos(hit, event.pos[0])
        elif event.type == pygame.MOUSEBUTTONUP and event.button == 1:
            self.dragging_slider = None
            self._reset_active(self.root)
        elif event.type == pygame.KEYDOWN and self.focused_node:
            inp = self.focused_node
            if event.key == pygame.K_BACKSPACE:
                inp.value = inp.value[:-1]
                inp.invalidate()
                cb = self.callbacks.get((inp.id, "change"))
                if cb:
                    cb(inp)
            elif event.key in (pygame.K_RETURN, pygame.K_KP_ENTER):
                cb = self.callbacks.get((inp.id, "submit"))
                if cb:
                    cb(inp)
            elif event.unicode and event.unicode.isprintable():
                inp.value += event.unicode
                inp.invalidate()
                cb = self.callbacks.get((inp.id, "change"))
                if cb:
                    cb(inp)

    def _find_scroll_at(self, node: Node, pos) -> Node | None:
        for ch in reversed(node.children):
            found = self._find_scroll_at(ch, pos)
            if found:
                return found
        if node.tag == "scroll" and node.rect.collidepoint(pos):
            return node
        return None

    def _hit_test(self, node: Node, pos) -> Node | None:
        for ch in reversed(node.children):
            res = self._hit_test(ch, pos)
            if res:
                return res
        if node.rect.collidepoint(pos) and node.tag in ("button", "input", "slider"):
            return node
        return None

    def _update_hover(self, node: Node, pos):
        over = node.rect.collidepoint(pos)
        if node.state != "active" and node.tag in ("button", "input", "slider"):
            new_state = "hover" if over else "normal"
            if new_state != node.state:
                node.state = new_state
                self.resolve_styles(node)
        for ch in node.children:
            self._update_hover(ch, pos)

    def _reset_active(self, node: Node):
        if node.state == "active":
            node.state = "normal"
            self.resolve_styles(node)
        for ch in node.children:
            self._reset_active(ch)

    def draw(self, screen: pygame.Surface):
        if self.root:
            self._render_node(screen, self.root, time.monotonic())
