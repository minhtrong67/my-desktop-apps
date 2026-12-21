/**
 * Markup engine shared by the capture overlay and the image editor.
 * Annotations stay editable objects until export; blur / pixelate / redact are rendered
 * from the real base pixels, so they are part of every exported image.
 */

export type Tool =
  | "select" | "pen" | "highlighter" | "eraser" | "rect" | "ellipse"
  | "line" | "arrow" | "text" | "blur" | "pixelate" | "redact";

export type AnnType = Exclude<Tool, "select" | "eraser">;

export interface Ann {
  id: number;
  type: AnnType;
  color: string;
  width: number;
  opacity: number;
  pts: number[];
  x1: number; y1: number; x2: number; y2: number;
  text: string;
  size: number;
  rot: number;
}

export interface Style { color: string; width: number; opacity: number; }

type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "p1" | "p2" | "rot";
interface Snap { base: HTMLCanvasElement; anns: string; }
interface Drag {
  mode: "draw" | "move" | "resize" | "rotate" | "erase";
  handle?: Handle;
  sx: number; sy: number;
  orig?: Ann;
  ann?: Ann;
  moved: boolean;
}

const BOX: AnnType[] = ["rect", "ellipse", "text", "blur", "pixelate", "redact"];
const ROTATABLE: AnnType[] = ["rect", "ellipse", "text", "redact"];
const FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';

const measureCtx = document.createElement("canvas").getContext("2d")!;

function textMetrics(a: Ann) {
  measureCtx.font = `${a.size}px ${FONT}`;
  const lines = (a.text || " ").split("\n");
  const w = Math.max(...lines.map((l) => measureCtx.measureText(l || " ").width));
  return { w, h: lines.length * a.size * 1.25, lines };
}

export function bbox(a: Ann) {
  if (a.type === "pen" || a.type === "highlighter") {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (let i = 0; i < a.pts.length; i += 2) {
      x1 = Math.min(x1, a.pts[i]); x2 = Math.max(x2, a.pts[i]);
      y1 = Math.min(y1, a.pts[i + 1]); y2 = Math.max(y2, a.pts[i + 1]);
    }
    const r = a.width;
    return { x1: x1 - r, y1: y1 - r, x2: x2 + r, y2: y2 + r };
  }
  if (a.type === "text") {
    const m = textMetrics(a);
    return { x1: a.x1, y1: a.y1, x2: a.x1 + m.w, y2: a.y1 + m.h };
  }
  return { x1: Math.min(a.x1, a.x2), y1: Math.min(a.y1, a.y2), x2: Math.max(a.x1, a.x2), y2: Math.max(a.y1, a.y2) };
}

const centerOf = (a: Ann) => { const b = bbox(a); return { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }; };
const rotPt = (x: number, y: number, deg: number) => {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return { x: x * c - y * s, y: x * s + y * c };
};
const toLocal = (a: Ann, x: number, y: number) => {
  const c = centerOf(a);
  const p = rotPt(x - c.x, y - c.y, -a.rot);
  return { x: p.x + c.x, y: p.y + c.y };
};
function distSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
  let t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export class Markup {
  base: HTMLCanvasElement;
  readonly canvas = document.createElement("canvas");
  private ctx = this.canvas.getContext("2d")!;
  anns: Ann[] = [];
  tool: Tool = "pen";
  style: Style = { color: "#ff3b30", width: 4, opacity: 1 };
  selected: number | null = null;
  scale = 1; // image pixels per CSS pixel
  onChange: () => void = () => {};
  onEditText: (a: Ann | null) => void = () => {};
  private states: Snap[] = [];
  private idx = 0;
  private drag: Drag | null = null;
  private nid = 1;
  private tmp = document.createElement("canvas");

  constructor(base: HTMLCanvasElement) {
    this.base = base;
    this.states = [{ base, anns: "[]" }];
    this.sizeCanvas();
    this.render();
  }

  get width() { return this.base.width; }
  get height() { return this.base.height; }
  get canUndo() { return this.idx > 0; }
  get canRedo() { return this.idx < this.states.length - 1; }
  get hasChanges() { return this.idx > 0; }
  get selectedAnn() { return this.anns.find((a) => a.id === this.selected) ?? null; }

  private sizeCanvas() {
    this.canvas.width = this.base.width;
    this.canvas.height = this.base.height;
  }

  // ---------------------------------------------------------------- history
  private commit() {
    this.states = this.states.slice(0, this.idx + 1);
    this.states.push({ base: this.base, anns: JSON.stringify(this.anns) });
    this.idx = this.states.length - 1;
    this.onChange();
  }
  private restore() {
    const s = this.states[this.idx];
    if (s.base !== this.base) { this.base = s.base; this.sizeCanvas(); }
    this.anns = JSON.parse(s.anns);
    if (!this.anns.some((a) => a.id === this.selected)) this.selected = null;
    this.render();
    this.onChange();
  }
  undo() { if (this.canUndo) { this.idx--; this.restore(); } }
  redo() { if (this.canRedo) { this.idx++; this.restore(); } }
  clear() { if (this.anns.length) { this.anns = []; this.selected = null; this.commit(); this.render(); } }

  // ---------------------------------------------------------------- creation helpers
  private make(type: AnnType, x: number, y: number): Ann {
    const hl = type === "highlighter";
    return {
      id: this.nid++, type,
      color: type === "redact" ? "#000000" : hl && this.style.color === "#ff3b30" ? "#ffd60a" : this.style.color,
      width: hl ? Math.max(this.style.width * 3, 12) : this.style.width,
      opacity: hl ? Math.min(this.style.opacity, 0.4) : type === "redact" ? 1 : this.style.opacity,
      pts: type === "pen" || hl ? [x, y] : [], x1: x, y1: y, x2: x, y2: y,
      text: "", size: Math.max(16, this.style.width * 5 + 8), rot: 0,
    };
  }

  addRedactBoxes(rects: { x: number; y: number; w: number; h: number }[]) {
    for (const r of rects) {
      const a = this.make("redact", r.x, r.y);
      a.x2 = r.x + r.w; a.y2 = r.y + r.h;
      this.anns.push(a);
    }
    if (rects.length) { this.commit(); this.render(); }
  }

  // ---------------------------------------------------------------- handles
  private handlePoints(a: Ann): { h: Handle; x: number; y: number }[] {
    if (a.type === "line" || a.type === "arrow") return [{ h: "p1", x: a.x1, y: a.y1 }, { h: "p2", x: a.x2, y: a.y2 }];
    if (a.type === "pen" || a.type === "highlighter") return [];
    const b = bbox(a), c = centerOf(a);
    const loc: [Handle, number, number][] = [
      ["nw", b.x1, b.y1], ["n", c.x, b.y1], ["ne", b.x2, b.y1], ["e", b.x2, c.y],
      ["se", b.x2, b.y2], ["s", c.x, b.y2], ["sw", b.x1, b.y2], ["w", b.x1, c.y],
    ];
    const out = loc
      .filter(([h]) => a.type !== "text" || h === "se")
      .map(([h, x, y]) => {
        const p = rotPt(x - c.x, y - c.y, a.rot);
        return { h, x: p.x + c.x, y: p.y + c.y };
      });
    if (ROTATABLE.includes(a.type)) {
      const p = rotPt(0, b.y1 - c.y - 26 * this.scale, a.rot);
      out.push({ h: "rot", x: p.x + c.x, y: p.y + c.y });
    }
    return out;
  }

  private hitHandle(a: Ann, x: number, y: number): Handle | null {
    const r = 9 * this.scale;
    for (const p of this.handlePoints(a)) if (Math.hypot(p.x - x, p.y - y) <= r) return p.h;
    return null;
  }

  private hitAnn(a: Ann, x: number, y: number): boolean {
    const tol = 6 * this.scale;
    if (a.type === "pen" || a.type === "highlighter") {
      const r = a.width / 2 + tol;
      if (a.pts.length === 2) return Math.hypot(x - a.pts[0], y - a.pts[1]) <= r;
      for (let i = 0; i + 3 < a.pts.length; i += 2)
        if (distSeg(x, y, a.pts[i], a.pts[i + 1], a.pts[i + 2], a.pts[i + 3]) <= r) return true;
      return false;
    }
    if (a.type === "line" || a.type === "arrow") return distSeg(x, y, a.x1, a.y1, a.x2, a.y2) <= a.width / 2 + tol;
    const p = ROTATABLE.includes(a.type) ? toLocal(a, x, y) : { x, y };
    const b = bbox(a);
    return p.x >= b.x1 - tol && p.x <= b.x2 + tol && p.y >= b.y1 - tol && p.y <= b.y2 + tol;
  }

  private topAt(x: number, y: number): Ann | null {
    for (let i = this.anns.length - 1; i >= 0; i--) if (this.hitAnn(this.anns[i], x, y)) return this.anns[i];
    return null;
  }

  private translate(a: Ann, dx: number, dy: number) {
    a.x1 += dx; a.x2 += dx; a.y1 += dy; a.y2 += dy;
    for (let i = 0; i < a.pts.length; i += 2) { a.pts[i] += dx; a.pts[i + 1] += dy; }
  }

  // ---------------------------------------------------------------- pointer input (image px)
  pointerDown(x: number, y: number, scale: number, detail = 1) {
    this.scale = scale;
    const sel = this.selectedAnn;
    if (sel) {
      const h = this.hitHandle(sel, x, y);
      if (h) {
        this.drag = { mode: h === "rot" ? "rotate" : "resize", handle: h, sx: x, sy: y, orig: JSON.parse(JSON.stringify(sel)), ann: sel, moved: false };
        return;
      }
    }
    if (this.tool === "eraser") {
      this.drag = { mode: "erase", sx: x, sy: y, moved: false };
      this.eraseAt(x, y);
      return;
    }
    if (this.tool === "select") {
      const a = this.topAt(x, y);
      this.selected = a ? a.id : null;
      if (a && a.type === "text" && detail >= 2) { this.onEditText(a); this.render(); this.onChange(); return; }
      if (a) this.drag = { mode: "move", sx: x, sy: y, orig: JSON.parse(JSON.stringify(a)), ann: a, moved: false };
      this.render(); this.onChange();
      return;
    }
    if (this.tool === "text") {
      const hit = this.topAt(x, y);
      if (hit && hit.type === "text") { this.selected = hit.id; this.onEditText(hit); this.render(); this.onChange(); return; }
      const a = this.make("text", x, y);
      a.x2 = x; a.y2 = y;
      a.pts = [];
      this.anns.push(a);
      this.selected = a.id;
      this.onEditText(a);
      this.render();
      return;
    }
    const a = this.make(this.tool as AnnType, x, y);
    this.anns.push(a);
    this.selected = null;
    this.drag = { mode: "draw", sx: x, sy: y, ann: a, moved: false };
    this.render();
  }

  pointerMove(x: number, y: number, scale: number) {
    this.scale = scale;
    const d = this.drag;
    if (!d) return;
    d.moved = true;
    if (d.mode === "erase") { this.eraseAt(x, y); return; }
    const a = d.ann!;
    if (d.mode === "draw") {
      if (a.type === "pen" || a.type === "highlighter") a.pts.push(x, y);
      else { a.x2 = x; a.y2 = y; }
    } else if (d.mode === "move") {
      const o = d.orig!;
      Object.assign(a, JSON.parse(JSON.stringify(o)));
      this.translate(a, x - d.sx, y - d.sy);
    } else if (d.mode === "rotate") {
      const c = centerOf(d.orig!);
      a.rot = (Math.atan2(y - c.y, x - c.x) * 180) / Math.PI + 90;
    } else if (d.mode === "resize") {
      this.resize(a, d.orig!, d.handle!, x, y);
    }
    this.render();
  }

  pointerUp() {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.mode === "erase") { if (d.moved || true) this.commitIfChanged(); return; }
    const a = d.ann;
    if (d.mode === "draw" && a) {
      const tiny = !(a.type === "pen" || a.type === "highlighter") && Math.hypot(a.x2 - a.x1, a.y2 - a.y1) < 3 * this.scale;
      const dot = (a.type === "pen" || a.type === "highlighter") && false;
      if (tiny || dot) { this.anns = this.anns.filter((q) => q.id !== a.id); this.render(); return; }
      if (!(a.type === "pen" || a.type === "highlighter") && a.type !== "line" && a.type !== "arrow") {
        const b = bbox(a); a.x1 = b.x1; a.y1 = b.y1; a.x2 = b.x2; a.y2 = b.y2;
      }
      this.selected = a.id;
      this.commit();
    } else if (d.moved) {
      this.commit();
    }
    this.render();
  }

  private erased = false;
  private eraseAt(x: number, y: number) {
    const a = this.topAt(x, y);
    if (a) { this.anns = this.anns.filter((q) => q.id !== a.id); this.erased = true; this.render(); }
  }
  private commitIfChanged() { if (this.erased) { this.erased = false; this.selected = null; this.commit(); } }

  private resize(a: Ann, o: Ann, h: Handle, x: number, y: number) {
    if (h === "p1") { a.x1 = x; a.y1 = y; return; }
    if (h === "p2") { a.x2 = x; a.y2 = y; return; }
    if (a.type === "text") {
      const b = bbox(o);
      const f = Math.max(0.2, (x - b.x1) / Math.max(1, b.x2 - b.x1));
      a.size = Math.max(8, o.size * f);
      return;
    }
    const b = bbox(o), c = centerOf(o);
    const p = rotPt(x - c.x, y - c.y, -o.rot); // pointer in the shape's local frame
    let L = b.x1 - c.x, T = b.y1 - c.y, R = b.x2 - c.x, B = b.y2 - c.y;
    if (h.includes("w")) L = Math.min(p.x, R - 2);
    if (h.includes("e")) R = Math.max(p.x, L + 2);
    if (h.includes("n")) T = Math.min(p.y, B - 2);
    if (h.includes("s")) B = Math.max(p.y, T + 2);
    const off = rotPt((L + R) / 2, (T + B) / 2, o.rot);
    const nc = { x: c.x + off.x, y: c.y + off.y };
    a.x1 = nc.x - (R - L) / 2; a.x2 = nc.x + (R - L) / 2;
    a.y1 = nc.y - (B - T) / 2; a.y2 = nc.y + (B - T) / 2;
  }

  // ---------------------------------------------------------------- text editing
  setText(a: Ann, text: string) {
    if (!text.trim()) {
      this.anns = this.anns.filter((q) => q.id !== a.id);
      this.selected = null;
    } else a.text = text;
    this.commit();
    this.render();
  }

  deleteSelected() {
    if (this.selected == null) return;
    this.anns = this.anns.filter((q) => q.id !== this.selected);
    this.selected = null;
    this.commit();
    this.render();
  }

  applyStyle(p: Partial<Style>) {
    Object.assign(this.style, p);
    const a = this.selectedAnn;
    if (!a) return;
    if (p.color && a.type !== "redact") a.color = p.color;
    if (p.width !== undefined) { a.width = a.type === "highlighter" ? Math.max(p.width * 3, 12) : p.width; if (a.type === "text") a.size = Math.max(16, p.width * 5 + 8); }
    if (p.opacity !== undefined && a.type !== "redact") a.opacity = p.opacity;
    this.commit();
    this.render();
  }

  // ---------------------------------------------------------------- image operations (editor)
  private bake(): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = this.base.width; c.height = this.base.height;
    this.paint(c.getContext("2d")!, false);
    return c;
  }
  private replaceBase(c: HTMLCanvasElement) {
    this.base = c; this.anns = []; this.selected = null;
    this.sizeCanvas(); this.commit(); this.render();
  }
  crop(x: number, y: number, w: number, h: number) {
    x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y));
    w = Math.min(Math.round(w), this.width - x); h = Math.min(Math.round(h), this.height - y);
    if (w < 2 || h < 2) return;
    const src = this.bake(), c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d")!.drawImage(src, x, y, w, h, 0, 0, w, h);
    this.replaceBase(c);
  }
  rotate(dir: 1 | -1) {
    const src = this.bake(), c = document.createElement("canvas");
    c.width = src.height; c.height = src.width;
    const g = c.getContext("2d")!;
    g.translate(c.width / 2, c.height / 2); g.rotate((dir * Math.PI) / 2);
    g.drawImage(src, -src.width / 2, -src.height / 2);
    this.replaceBase(c);
  }
  flip(axis: "h" | "v") {
    const src = this.bake(), c = document.createElement("canvas");
    c.width = src.width; c.height = src.height;
    const g = c.getContext("2d")!;
    if (axis === "h") { g.translate(c.width, 0); g.scale(-1, 1); } else { g.translate(0, c.height); g.scale(1, -1); }
    g.drawImage(src, 0, 0);
    this.replaceBase(c);
  }
  resizeImage(w: number, h: number) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const src = this.bake(), c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(src, 0, 0, w, h);
    this.replaceBase(c);
  }

  pixelAt(x: number, y: number): [number, number, number] | null {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    const d = this.base.getContext("2d", { willReadFrequently: true })!.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    return [d[0], d[1], d[2]];
  }

  // ---------------------------------------------------------------- rendering
  render() {
    this.paint(this.ctx, true);
  }

  private paint(g: CanvasRenderingContext2D, ui: boolean) {
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.drawImage(this.base, 0, 0);
    for (const a of this.anns) this.draw(g, a);
    if (ui) {
      const s = this.selectedAnn;
      if (s) this.drawSelection(g, s);
    }
  }

  private draw(g: CanvasRenderingContext2D, a: Ann) {
    g.save();
    g.globalAlpha = a.opacity;
    g.strokeStyle = a.color; g.fillStyle = a.color;
    g.lineWidth = a.width; g.lineCap = "round"; g.lineJoin = "round";
    const b = bbox(a), c = centerOf(a);
    if (ROTATABLE.includes(a.type) && a.rot) { g.translate(c.x, c.y); g.rotate((a.rot * Math.PI) / 180); g.translate(-c.x, -c.y); }
    switch (a.type) {
      case "pen": case "highlighter": {
        g.beginPath();
        g.moveTo(a.pts[0], a.pts[1]);
        if (a.pts.length === 2) g.lineTo(a.pts[0] + 0.01, a.pts[1]);
        for (let i = 2; i < a.pts.length; i += 2) g.lineTo(a.pts[i], a.pts[i + 1]);
        g.stroke();
        break;
      }
      case "rect": g.strokeRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1); break;
      case "ellipse":
        g.beginPath();
        g.ellipse(c.x, c.y, Math.max(1, (b.x2 - b.x1) / 2), Math.max(1, (b.y2 - b.y1) / 2), 0, 0, Math.PI * 2);
        g.stroke();
        break;
      case "line": g.beginPath(); g.moveTo(a.x1, a.y1); g.lineTo(a.x2, a.y2); g.stroke(); break;
      case "arrow": {
        const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1), head = a.width * 3 + 10;
        g.beginPath(); g.moveTo(a.x1, a.y1); g.lineTo(a.x2, a.y2); g.stroke();
        g.beginPath();
        g.moveTo(a.x2, a.y2);
        g.lineTo(a.x2 - head * Math.cos(ang - 0.45), a.y2 - head * Math.sin(ang - 0.45));
        g.lineTo(a.x2 - head * Math.cos(ang + 0.45), a.y2 - head * Math.sin(ang + 0.45));
        g.closePath(); g.fill();
        break;
      }
      case "text": {
        const m = textMetrics(a);
        g.font = `${a.size}px ${FONT}`; g.textBaseline = "top";
        m.lines.forEach((l, i) => g.fillText(l, a.x1, a.y1 + i * a.size * 1.25));
        break;
      }
      case "redact": g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1); break;
      case "blur": {
        const w = b.x2 - b.x1, h = b.y2 - b.y1, r = Math.max(4, a.width * 1.6), pad = r * 3;
        g.beginPath(); g.rect(b.x1, b.y1, w, h); g.clip();
        g.globalAlpha = 1;
        g.filter = `blur(${r}px)`;
        const sx = Math.max(0, b.x1 - pad), sy = Math.max(0, b.y1 - pad);
        const sw = Math.min(this.base.width - sx, w + pad * 2), sh = Math.min(this.base.height - sy, h + pad * 2);
        g.drawImage(this.base, sx, sy, sw, sh, sx, sy, sw, sh);
        break;
      }
      case "pixelate": {
        const w = Math.max(1, b.x2 - b.x1), h = Math.max(1, b.y2 - b.y1), blk = Math.max(4, a.width * 1.8);
        const tw = Math.max(1, Math.ceil(w / blk)), th = Math.max(1, Math.ceil(h / blk));
        this.tmp.width = tw; this.tmp.height = th;
        const t = this.tmp.getContext("2d")!;
        t.imageSmoothingEnabled = true;
        t.clearRect(0, 0, tw, th);
        t.drawImage(this.base, b.x1, b.y1, w, h, 0, 0, tw, th);
        g.globalAlpha = 1;
        g.imageSmoothingEnabled = false;
        g.drawImage(this.tmp, 0, 0, tw, th, b.x1, b.y1, tw * blk, th * blk);
        break;
      }
    }
    g.restore();
  }

  private drawSelection(g: CanvasRenderingContext2D, a: Ann) {
    g.save();
    const s = this.scale, accent = "#0f6cbd";
    g.lineWidth = 1.5 * s; g.strokeStyle = accent; g.fillStyle = "#fff";
    const b = bbox(a), c = centerOf(a);
    if (a.type !== "line" && a.type !== "arrow") {
      g.save();
      if (ROTATABLE.includes(a.type) && a.rot) { g.translate(c.x, c.y); g.rotate((a.rot * Math.PI) / 180); g.translate(-c.x, -c.y); }
      g.setLineDash([5 * s, 4 * s]);
      g.strokeRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1);
      g.restore();
    }
    g.setLineDash([]);
    for (const p of this.handlePoints(a)) {
      g.beginPath();
      g.arc(p.x, p.y, 5 * s, 0, Math.PI * 2);
      g.fill(); g.stroke();
    }
    g.restore();
  }

  private flatten(white: boolean): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = this.base.width; c.height = this.base.height;
    const g = c.getContext("2d", { willReadFrequently: !white })!;
    if (white) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(this.base, 0, 0); // annotations are painted over the (possibly transparent) base
    for (const a of this.anns) this.draw(g, a);
    return c;
  }

  /** Flattened result. JPEG has no alpha, so it gets a white backdrop. */
  async toBlob(type: "image/png" | "image/jpeg", quality = 0.9): Promise<Blob> {
    const c = this.flatten(type === "image/jpeg");
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), type, quality));
  }

  /** Raw RGBA of the flattened result: the fastest path to the clipboard (no PNG round trip). */
  toImageData(): ImageData {
    const c = this.flatten(false);
    return c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
  }
}

export function canvasFromImage(img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(sw)); c.height = Math.max(1, Math.round(sh));
  c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("image load failed"));
    i.src = url;
  });
}
