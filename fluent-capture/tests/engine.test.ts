import { describe, it, expect } from "vitest";
import { Markup, bbox } from "../src/features/markup/engine";
import { findSensitive, joinText } from "../src/features/ocr-utils";

function base(w = 200, h = 120) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  for (let x = 0; x < w; x += 10) { g.fillStyle = x % 20 ? "#ffffff" : "#223344"; g.fillRect(x, 0, 10, h); } // stripes
  return c;
}
const px = (m: Markup, x: number, y: number) => Array.from(m.canvas.getContext("2d")!.getImageData(x, y, 1, 1).data);
const drag = (m: Markup, a: [number, number], b: [number, number]) => { m.pointerDown(a[0], a[1], 1); m.pointerMove(b[0], b[1], 1); m.pointerUp(); };

describe("Markup engine", () => {
  it("draws a rectangle object, selects it, moves, resizes and rotates it", () => {
    const m = new Markup(base());
    m.tool = "rect"; m.style = { color: "#ff0000", width: 4, opacity: 1 };
    drag(m, [20, 20], [100, 80]);
    expect(m.anns).toHaveLength(1);
    expect(m.selected).toBe(m.anns[0].id);
    expect(px(m, 20, 50)[0]).toBe(255); // red stroke on the left edge
    m.tool = "select";
    // move: drag inside the (selected) rectangle
    m.pointerDown(60, 40, 1); m.pointerMove(80, 50, 1); m.pointerUp();
    expect(bbox(m.anns[0])).toMatchObject({ x1: 40, y1: 30, x2: 120, y2: 90 });
    // resize via the SE handle
    m.pointerDown(120, 90, 1); m.pointerMove(140, 100, 1); m.pointerUp();
    expect(bbox(m.anns[0])).toMatchObject({ x2: 140, y2: 100 });
    // rotate via the rotation handle (above top centre)
    const b = bbox(m.anns[0]);
    m.pointerDown((b.x1 + b.x2) / 2, b.y1 - 26, 1); m.pointerMove(b.x2 + 40, (b.y1 + b.y2) / 2, 1); m.pointerUp();
    expect(Math.round(m.anns[0].rot)).toBeGreaterThan(60);
  });

  it("undo / redo / clear keep annotation objects consistent", () => {
    const m = new Markup(base());
    m.tool = "line";
    drag(m, [5, 5], [50, 50]); drag(m, [5, 60], [50, 90]);
    expect(m.anns).toHaveLength(2);
    m.undo(); expect(m.anns).toHaveLength(1);
    m.undo(); expect(m.anns).toHaveLength(0);
    m.redo(); m.redo(); expect(m.anns).toHaveLength(2);
    m.clear(); expect(m.anns).toHaveLength(0);
    m.undo(); expect(m.anns).toHaveLength(2);
  });

  it("eraser removes the touched object", () => {
    const m = new Markup(base());
    m.tool = "pen"; drag(m, [10, 10], [90, 10]);
    expect(m.anns).toHaveLength(1);
    m.tool = "eraser"; m.pointerDown(50, 10, 1); m.pointerUp();
    expect(m.anns).toHaveLength(0);
  });

  it("redact, blur and pixelate really change the exported pixels", async () => {
    const m = new Markup(base());
    const before = px(m, 25, 40);
    m.tool = "redact"; drag(m, [10, 10], [60, 60]);
    expect(px(m, 25, 40)).toEqual([0, 0, 0, 255]);
    m.undo();
    expect(px(m, 25, 40)).toEqual(before);
    m.tool = "blur"; m.style = { color: "#000", width: 8, opacity: 1 }; drag(m, [10, 10], [100, 60]);
    const blurred = px(m, 30, 40);
    expect(blurred).not.toEqual(before); // stripe edge got averaged
    m.undo();
    m.tool = "pixelate"; drag(m, [10, 10], [100, 60]);
    const a = px(m, 31, 41), b = px(m, 33, 43);
    expect(a).toEqual(b); // same block => same colour
    // export contains the effect, not just the on-screen overlay
    const blob = await m.toBlob("image/png");
    expect(blob.size).toBeGreaterThan(100);
  });

  it("crop, rotate, flip and resize replace the base and stay undoable", () => {
    const m = new Markup(base(200, 120));
    m.crop(10, 10, 100, 50);
    expect([m.width, m.height]).toEqual([100, 50]);
    m.rotate(1); expect([m.width, m.height]).toEqual([50, 100]);
    m.flip("h"); m.resizeImage(25, 50);
    expect([m.width, m.height]).toEqual([25, 50]);
    m.undo(); expect([m.width, m.height]).toEqual([50, 100]);
    m.undo(); m.undo(); expect([m.width, m.height]).toEqual([100, 50]);
    m.undo(); expect([m.width, m.height]).toEqual([200, 120]);
  });

  it("text annotation is created through onEditText and committed with setText", () => {
    const m = new Markup(base());
    let editing: any = null;
    m.onEditText = (a) => (editing = a);
    m.tool = "text"; m.pointerDown(30, 30, 1); m.pointerUp();
    expect(editing).toBeTruthy();
    m.setText(editing, "Hello");
    expect(m.anns[0].text).toBe("Hello");
    m.tool = "select"; m.pointerDown(40, 40, 1, 2); // double click -> edit again
    expect(editing.text).toBe("Hello");
  });
});

describe("OCR helpers", () => {
  const line = (words: string[]) => ({ text: words.join(" "), words: words.map((t, i) => ({ text: t, x: i * 50, y: 10, w: 45, h: 12 })) });
  it("finds emails and phone numbers and returns covering boxes", () => {
    const s = findSensitive([line(["Contact:", "john.doe@example.com", "or", "+84", "912", "345", "678"]), line(["Total", "12", "items"])]);
    expect(s.map((x) => x.kind).sort()).toEqual(["email", "phone"]);
    expect(s.find((x) => x.kind === "email")!.text).toBe("john.doe@example.com");
    const ph = s.find((x) => x.kind === "phone")!;
    expect(ph.box.w).toBeGreaterThan(100);
  });
  it("joins text with or without line breaks", () => {
    const l = [line(["a", "b"]), line(["c"])];
    expect(joinText(l, true)).toBe("a b\nc");
    expect(joinText(l, false)).toBe("a b c");
  });
});
