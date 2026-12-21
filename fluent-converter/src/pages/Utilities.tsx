import { For, Show, Switch as SwitchC, Match, createSignal } from "solid-js";
import { Braces, Type as TypeIcon, FileSearch, Copy } from "lucide";
import { Button, Card, Segmented, Select, PageHeader, ErrorState, TextField, Row } from "../components/ui";
import { Icon } from "../lib/icons";
import { api, errorMessage, pickFiles, pickFolder } from "../lib/tauri";
import { formatBytes } from "../lib/format";
import { t } from "../lib/i18n";
import type { DirSize, DupGroup, MetaItem } from "../lib/types";
import { toast } from "../stores/toast";

type Tool = "json" | "base64" | "url" | "html" | "uuid" | "time" | "color" | "hash" | "case" | "lines" | "count" | "meta" | "hashfile" | "size" | "dups";

const groups: { id: "dev" | "text" | "files"; tools: Tool[] }[] = [
  { id: "dev", tools: ["json", "base64", "url", "html", "uuid", "time", "color", "hash"] },
  { id: "text", tools: ["case", "lines", "count"] },
  { id: "files", tools: ["meta", "hashfile", "size", "dups"] },
];
const labels: Record<Tool, string> = {
  json: "JSON formatter / validator", base64: "Base64", url: "URL encode / decode", html: "HTML entities", uuid: "UUID generator", time: "Timestamp converter",
  color: "Color converter", hash: "Text hash", case: "Case converter", lines: "Line tools", count: "Text counter",
  meta: "File metadata & EXIF", hashfile: "File hash", size: "Folder size", dups: "Duplicate finder",
};

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); toast.success(t("common.copy")); } catch { toast.error("Clipboard unavailable"); }
}

export default function Utilities() {
  const [group, setGroup] = createSignal<"dev" | "text" | "files">("dev");
  const [tool, setTool] = createSignal<Tool>("json");
  const tools = () => groups.find((g) => g.id === group())!.tools;
  return (
    <div>
      <PageHeader title={t("util.title")} />
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <Segmented value={group()} onChange={(g) => { setGroup(g); setTool(groups.find((x) => x.id === g)!.tools[0]!); }}
          options={[{ value: "dev", label: t("util.dev") }, { value: "text", label: t("util.text") }, { value: "files", label: t("util.files") }]} />
        <Select value={tool()} onChange={setTool} options={tools().map((x) => ({ value: x, label: labels[x] }))} class="!w-64" />
      </div>
      <Card class="p-4 anim-in">
        <SwitchC>
          <Match when={tool() === "json"}><JsonTool /></Match>
          <Match when={tool() === "base64"}><TransformTool a="Encode" b="Decode" fa={(s) => btoa(unescape(encodeURIComponent(s)))} fb={(s) => decodeURIComponent(escape(atob(s.trim())))} /></Match>
          <Match when={tool() === "url"}><TransformTool a="Encode" b="Decode" fa={encodeURIComponent} fb={decodeURIComponent} /></Match>
          <Match when={tool() === "html"}><TransformTool a="Encode" b="Decode" fa={htmlEncode} fb={htmlDecode} /></Match>
          <Match when={tool() === "uuid"}><UuidTool /></Match>
          <Match when={tool() === "time"}><TimeTool /></Match>
          <Match when={tool() === "color"}><ColorTool /></Match>
          <Match when={tool() === "hash"}><HashText /></Match>
          <Match when={tool() === "case"}><CaseTool /></Match>
          <Match when={tool() === "lines"}><LinesTool /></Match>
          <Match when={tool() === "count"}><CountTool /></Match>
          <Match when={tool() === "meta"}><MetaTool /></Match>
          <Match when={tool() === "hashfile"}><HashFileTool /></Match>
          <Match when={tool() === "size"}><SizeTool /></Match>
          <Match when={tool() === "dups"}><DupTool /></Match>
        </SwitchC>
      </Card>
    </div>
  );
}

const htmlEncode = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const htmlDecode = (s: string) => new DOMParser().parseFromString(s, "text/html").documentElement.textContent ?? "";

function Area(props: { value: string; onChange?: (v: string) => void; rows?: number; readonly?: boolean; placeholder?: string }) {
  return <textarea class="field selectable w-full" rows={props.rows ?? 9} readonly={props.readonly} placeholder={props.placeholder} value={props.value} onInput={(e) => props.onChange?.(e.currentTarget.value)} />;
}

function Output(props: { text: string }) {
  return (
    <div class="relative">
      <Area value={props.text} readonly />
      <Show when={props.text}><button class="btn btn-sm absolute right-2 top-2" onClick={() => copy(props.text)}><Icon icon={Copy} size={14} />{t("common.copy")}</button></Show>
    </div>
  );
}

function JsonTool() {
  const [src, setSrc] = createSignal("");
  const [out, setOut] = createSignal("");
  const [err, setErr] = createSignal("");
  const go = (indent: number | undefined) => {
    try { setOut(JSON.stringify(JSON.parse(src()), null, indent)); setErr(""); } catch (e) { setErr(String(e)); setOut(""); }
  };
  return (
    <div class="space-y-3">
      <Area value={src()} onChange={setSrc} placeholder='{"hello": "world"}' />
      <div class="flex flex-wrap gap-2">
        <Button variant="accent" icon={Braces} onClick={() => go(2)}>Format</Button>
        <Button onClick={() => go(undefined)}>Minify</Button>
        <Button onClick={() => { try { JSON.parse(src()); setErr(""); setOut("✓ Valid JSON"); } catch (e) { setErr(String(e)); setOut(""); } }}>Validate</Button>
      </div>
      <Show when={err()}><ErrorState message={err()} /></Show>
      <Output text={out()} />
    </div>
  );
}

function TransformTool(props: { a: string; b: string; fa: (s: string) => string; fb: (s: string) => string }) {
  const [src, setSrc] = createSignal("");
  const [out, setOut] = createSignal("");
  const [err, setErr] = createSignal("");
  const go = (f: (s: string) => string) => { try { setOut(f(src())); setErr(""); } catch (e) { setErr(errorMessage(e) === "Unexpected error" ? "Invalid input" : String(e)); setOut(""); } };
  return (
    <div class="space-y-3">
      <Area value={src()} onChange={setSrc} rows={6} />
      <div class="flex gap-2"><Button variant="accent" onClick={() => go(props.fa)}>{props.a}</Button><Button onClick={() => go(props.fb)}>{props.b}</Button></div>
      <Show when={err()}><ErrorState message={err()} /></Show>
      <Output text={out()} />
    </div>
  );
}

function UuidTool() {
  const [n, setN] = createSignal(5);
  const [list, setList] = createSignal<string[]>([]);
  return (
    <div class="space-y-3">
      <div class="flex items-center gap-2"><Select value={n()} onChange={setN} options={[1, 5, 10, 25].map((v) => ({ value: v, label: String(v) }))} class="!w-24" />
        <Button variant="accent" onClick={() => setList(Array.from({ length: n() }, () => crypto.randomUUID()))}>Generate (v4)</Button></div>
      <Output text={list().join("\n")} />
    </div>
  );
}

function TimeTool() {
  const [v, setV] = createSignal(String(Math.floor(Date.now() / 1000)));
  const res = () => {
    const raw = v().trim();
    if (!raw) return "";
    const num = Number(raw);
    const d = Number.isFinite(num) && /^-?\d+(\.\d+)?$/.test(raw) ? new Date(Math.abs(num) > 1e11 ? num : num * 1000) : new Date(raw);
    if (isNaN(d.getTime())) return "Invalid date";
    return `Local: ${d.toString()}\nUTC:   ${d.toUTCString()}\nISO:   ${d.toISOString()}\nUnix:  ${Math.floor(d.getTime() / 1000)} s / ${d.getTime()} ms`;
  };
  return (
    <div class="space-y-3">
      <div class="flex gap-2"><TextField class="flex-1" value={v()} onChange={setV} placeholder="Unix seconds / ms or a date string" /><Button onClick={() => setV(String(Math.floor(Date.now() / 1000)))}>Now</Button></div>
      <Output text={res()} />
    </div>
  );
}

function ColorTool() {
  const [hex, setHex] = createSignal("#0f6cbd");
  const rgb = () => { const m = /^#?([0-9a-f]{6})$/i.exec(hex().trim()); if (!m) return null; const n = parseInt(m[1]!, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const; };
  const hsl = () => {
    const c = rgb(); if (!c) return null;
    const [r, g, b] = c.map((x) => x / 255) as [number, number, number];
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [Math.round(((h * 60) + 360) % 360), Math.round(s * 100), Math.round(l * 100)];
  };
  return (
    <div class="space-y-3">
      <div class="flex items-center gap-3"><input type="color" class="h-9 w-14 bg-transparent" value={rgb() ? `#${hex().replace("#", "")}` : "#000000"} onInput={(e) => setHex(e.currentTarget.value)} />
        <TextField class="w-40" value={hex()} onChange={setHex} /></div>
      <Show when={rgb()} fallback={<ErrorState message="Enter a 6-digit hex color, e.g. #0F6CBD" />}>
        <Output text={`HEX  ${hex().startsWith("#") ? hex() : "#" + hex()}\nRGB  rgb(${rgb()!.join(", ")})\nHSL  hsl(${hsl()![0]}, ${hsl()![1]}%, ${hsl()![2]}%)`} />
      </Show>
    </div>
  );
}

function HashText() {
  const [src, setSrc] = createSignal("");
  const [algo, setAlgo] = createSignal("SHA-256");
  const [out, setOut] = createSignal("");
  const go = async () => {
    const buf = await crypto.subtle.digest(algo(), new TextEncoder().encode(src()));
    setOut([...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""));
  };
  return (
    <div class="space-y-3">
      <Area value={src()} onChange={setSrc} rows={5} />
      <div class="flex gap-2"><Select value={algo()} onChange={setAlgo} options={["SHA-1", "SHA-256", "SHA-384", "SHA-512"].map((v) => ({ value: v, label: v }))} class="!w-40" /><Button variant="accent" onClick={go}>Hash</Button></div>
      <Output text={out()} />
    </div>
  );
}

const words = (s: string) => s.match(/[\p{L}\p{N}']+/gu) ?? [];
function CaseTool() {
  const [src, setSrc] = createSignal("");
  const [out, setOut] = createSignal("");
  const cases: [string, (s: string) => string][] = [
    ["UPPER", (s) => s.toUpperCase()], ["lower", (s) => s.toLowerCase()],
    ["Title Case", (s) => s.toLowerCase().replace(/(^|\s)\p{L}/gu, (m) => m.toUpperCase())],
    ["Sentence case", (s) => s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_m, a, b) => a + b.toUpperCase())],
    ["camelCase", (s) => words(s).map((w, i) => (i ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("")],
    ["PascalCase", (s) => words(s).map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase()).join("")],
    ["snake_case", (s) => words(s).map((w) => w.toLowerCase()).join("_")],
    ["kebab-case", (s) => words(s).map((w) => w.toLowerCase()).join("-")],
  ];
  return (
    <div class="space-y-3">
      <Area value={src()} onChange={setSrc} rows={5} />
      <div class="flex flex-wrap gap-2"><For each={cases}>{([n, f]) => <Button onClick={() => setOut(f(src()))}>{n}</Button>}</For></div>
      <Output text={out()} />
    </div>
  );
}

function LinesTool() {
  const [src, setSrc] = createSignal("");
  const [out, setOut] = createSignal("");
  const lines = () => src().split(/\r?\n/);
  const ops: [string, () => string][] = [
    ["Remove duplicates", () => [...new Set(lines())].join("\n")],
    ["Sort A→Z", () => [...lines()].sort((a, b) => a.localeCompare(b)).join("\n")],
    ["Sort Z→A", () => [...lines()].sort((a, b) => b.localeCompare(a)).join("\n")],
    ["Trim whitespace", () => lines().map((l) => l.trim()).join("\n")],
    ["Remove empty lines", () => lines().filter((l) => l.trim()).join("\n")],
    ["Collapse spaces", () => lines().map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n")],
    ["Reverse order", () => [...lines()].reverse().join("\n")],
  ];
  return (
    <div class="space-y-3">
      <Area value={src()} onChange={setSrc} rows={7} />
      <div class="flex flex-wrap gap-2"><For each={ops}>{([n, f]) => <Button onClick={() => setOut(f())}>{n}</Button>}</For></div>
      <Output text={out()} />
    </div>
  );
}

function CountTool() {
  const [src, setSrc] = createSignal("");
  const stats = () => {
    const s = src();
    return [["Characters", s.length], ["Without spaces", s.replace(/\s/g, "").length], ["Words", words(s).length], ["Lines", s ? s.split(/\r?\n/).length : 0], ["Bytes (UTF-8)", new TextEncoder().encode(s).length]] as const;
  };
  return (
    <div class="space-y-3">
      <Area value={src()} onChange={setSrc} rows={8} />
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-5"><For each={stats()}>{([l, v]) => <div class="card p-3"><div class="text-xs text-fg3">{l}</div><div class="text-lg font-semibold tabular-nums">{v}</div></div>}</For></div>
    </div>
  );
}

function PathPicker(props: { onPick: (p: string) => void; folder?: boolean; label: string }) {
  return <Button icon={FileSearch} onClick={async () => { if (props.folder) { const d = await pickFolder(); if (d) props.onPick(d); } else { const f = await pickFiles(undefined, false); if (f[0]) props.onPick(f[0]); } }}>{props.label}</Button>;
}

function MetaTool() {
  const [items, setItems] = createSignal<MetaItem[]>([]);
  const [err, setErr] = createSignal("");
  return (
    <div class="space-y-3">
      <PathPicker label={t("common.browse")} onPick={async (p) => { try { setItems(await api.metadata(p)); setErr(""); } catch (e) { setErr(errorMessage(e)); } }} />
      <Show when={err()}><ErrorState message={err()} /></Show>
      <Show when={items().length > 0}>
        <div class="divide-y divide-[var(--stroke)] rounded-card border border-line">
          <For each={items()}>{(i) => <Row title={i.key}><span class="selectable break-all text-right text-sm text-fg2">{i.value}</span></Row>}</For>
        </div>
      </Show>
    </div>
  );
}

function HashFileTool() {
  const [algo, setAlgo] = createSignal("sha256");
  const [out, setOut] = createSignal("");
  const [name, setName] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  return (
    <div class="space-y-3">
      <div class="flex gap-2">
        <Select value={algo()} onChange={setAlgo} options={["sha1", "sha256", "sha512"].map((v) => ({ value: v, label: v.toUpperCase() }))} class="!w-32" />
        <PathPicker label={t("common.browse")} onPick={async (p) => { setBusy(true); setName(p); try { setOut(await api.hashFile(p, algo())); } catch (e) { toast.error(errorMessage(e)); } setBusy(false); }} />
      </div>
      <Show when={busy()}><p class="text-sm text-fg2">Hashing…</p></Show>
      <Show when={name()}><p class="selectable break-all text-xs text-fg3">{name()}</p></Show>
      <Output text={out()} />
    </div>
  );
}

function SizeTool() {
  const [r, setR] = createSignal<DirSize | null>(null);
  return (
    <div class="space-y-3">
      <PathPicker folder label={t("common.browse")} onPick={async (p) => { try { setR(await api.dirSize(p)); } catch (e) { toast.error(errorMessage(e)); } }} />
      <Show when={r()}><Output text={`Size:    ${formatBytes(r()!.bytes)} (${r()!.bytes.toLocaleString()} bytes)\nFiles:   ${r()!.files.toLocaleString()}\nFolders: ${r()!.folders.toLocaleString()}`} /></Show>
    </div>
  );
}

function DupTool() {
  const [groupsF, setGroups] = createSignal<DupGroup[] | null>(null);
  const [busy, setBusy] = createSignal(false);
  return (
    <div class="space-y-3">
      <PathPicker folder label={t("common.browse")} onPick={async (p) => { setBusy(true); try { setGroups(await api.findDuplicates(p)); } catch (e) { toast.error(errorMessage(e)); } setBusy(false); }} />
      <Show when={busy()}><p class="text-sm text-fg2">Scanning…</p></Show>
      <Show when={groupsF()}>
        <Show when={groupsF()!.length > 0} fallback={<p class="text-sm text-fg2">No duplicates found.</p>}>
          <For each={groupsF()!}>
            {(g) => (
              <div class="rounded-card border border-line p-3 text-sm">
                <div class="mb-1 text-xs text-fg3">{g.files.length} × {formatBytes(g.size)}</div>
                <For each={g.files}>{(f) => <div class="selectable flex items-center gap-2 break-all"><span class="flex-1">{f}</span><Button small variant="subtle" onClick={() => api.openPath(f, true)}>{t("common.reveal")}</Button></div>}</For>
              </div>
            )}
          </For>
        </Show>
      </Show>
    </div>
  );
}

export { TypeIcon };
