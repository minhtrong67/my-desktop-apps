import { For, Show, Switch, Match, createMemo, createSignal, createEffect, createStore, onSettled, snapshot, reconcile, untrack } from "solid-js";
import { FilePlus2, FolderPlus, Trash2, Play, Upload, TriangleAlert, Save, FileWarning, X, Info } from "lucide";
import type { Category, CategoryCaps, FfStatus, FileInfo, Options, Preset } from "../lib/types";
import { Badge, Button, Card, Checkbox, Dialog, EmptyState, IconButton, NumberField, PageHeader, Row, Segmented, Select, Slider, Toggle, TextField } from "../components/ui";
import { TaskRow } from "../components/TaskRow";
import { Icon } from "../lib/icons";
import { api, errorMessage, pickFiles, pickFolder } from "../lib/tauri";
import { formatBytes } from "../lib/format";
import { t } from "../lib/i18n";
import { settings } from "../stores/settings";
import { tasks, run } from "../stores/queue";
import { installed } from "../stores/components";
import { InstallButton } from "../components/ComponentCards";
import { toast } from "../stores/toast";
import { dragging } from "../stores/drop";
import { goComponents, pendingFiles, setPendingFiles, pendingPreset, setPendingPreset, registerDrop, type PageId } from "../stores/nav";
import { capabilities, loadCaps } from "../stores/caps";
import { defaultOptions, defaultTarget, fpsList, heights } from "./converterConfig";

export default function Converter(props: { category: PageId }) {
  return <ConverterView category={props.category as Category} />;
}

function ConverterView(props: { category: Category }) {
  // The page is remounted per category (see Shell), so the category is constant for this instance.
  const category = untrack(() => props.category);
  const [files, setFiles] = createStore<FileInfo[]>([]);
  const [target, setTarget] = createSignal(defaultTarget[category]);
  const [options, setOptions] = createStore<Options>(untrack(() => defaultOptions(category, snapshot(settings))));
  const [customDir, setCustomDir] = createSignal<string | null>(null);
  const [useCustom, setUseCustom] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [ff, setFf] = createSignal<FfStatus | null>(null);
  const [presets, setPresets] = createSignal<Preset[]>([]);
  const [presetDialog, setPresetDialog] = createSignal(false);
  const [presetName, setPresetName] = createSignal("");

  createEffect(() => installed("ffmpeg"), (ok) => { if (ok && needsFfmpeg()) api.ffmpegStatus().then(setFf).catch(() => {}); });

  const caps = createMemo<CategoryCaps | undefined>(() => capabilities().find((c) => c.category === category));
  const outputCap = createMemo(() => caps()?.outputs?.find((o) => o.format === target()));
  const compatible = (f: FileInfo) => {
    const m = caps()?.matrix;
    return !m || (m[f.ext]?.includes(target()) ?? false);
  };
  const supported = createMemo(() => files.filter((f) => f.supported && compatible(f)));
  const unsupported = createMemo(() => files.filter((f) => !f.supported));
  const needsFfmpeg = () => category === "video" || category === "audio";
  const needsOffice = () => category === "document";
  const categoryTasks = createMemo(() => tasks.filter((x) => x.category === category).slice(-5).reverse());
  const totalSize = createMemo(() => supported().reduce((a, f) => a + f.size, 0));

  function applyPreset(p: Preset) {
    setTarget(p.target);
    setOptions(reconcile({ ...defaultOptions(category, snapshot(settings)), ...p.options }));
  }

  async function addPaths(paths: string[]) {
    if (!paths.length) return;
    try {
      const info = await api.inspect(paths, category);
      const known = new Set(files.map((f) => f.path));
      const fresh = info.filter((f) => !known.has(f.path));
      setFiles((l) => { l.push(...fresh); });
      if (!fresh.length) toast.info("Those files are already in the list");
    } catch (e) { toast.error(errorMessage(e)); }
  }

  const exts = () => {
    const c = caps();
    return c?.inputs ? c.inputs : undefined;
  };

  async function browse() { await addPaths(await pickFiles(exts())); }
  async function browseFolder() { const d = await pickFolder(); if (d) await addPaths([d]); }

  async function start() {
    if (busy() || supported().length === 0) return;
    setBusy(true);
    try {
      const created = await api.enqueue({
        category: category,
        files: supported().map((f) => f.path),
        target: target(),
        options: snapshot(options),
        outDir: useCustom() ? customDir() : null,
      });
      toast.success(`${t("conv.queued")} (${created.length})`);
      setFiles(reconcile([]));
    } catch (e) { toast.error(errorMessage(e)); }
    setBusy(false);
  }

  async function savePreset() {
    const name = presetName().trim();
    if (!name) return;
    const r = await run(api.savePreset({ id: null, name, category: category, target: target(), options: snapshot(options), favorite: false, isDefault: false }));
    if (r) { setPresets(r.filter((p) => p.category === category)); toast.success(name); }
    setPresetDialog(false);
    setPresetName("");
  }

  onSettled(() => {
    loadCaps();
    registerDrop(addPaths);
    const onAdd = () => browse();
    const onStart = () => start();
    window.addEventListener("fs:add-files", onAdd);
    window.addEventListener("fs:start", onStart);
    api.presets().then((all) => {
      const mine = all.filter((p) => p.category === category);
      setPresets(mine);
      const wanted = pendingPreset();
      const chosen = wanted != null ? mine.find((p) => p.id === wanted) : mine.find((p) => p.isDefault);
      if (chosen) applyPreset(chosen);
      setPendingPreset(null);
    }).catch(() => {});
    if (needsFfmpeg()) api.ffmpegStatus().then(setFf).catch(() => {});
    const pf = pendingFiles();
    if (pf && pf.page === category) { setPendingFiles(null); addPaths(pf.paths); }
    return () => {
      registerDrop(null);
      window.removeEventListener("fs:add-files", onAdd);
      window.removeEventListener("fs:start", onStart);
    };
  });

  const targetOptions = () => (caps()?.outputs ?? []).map((o) => ({ value: o.format, label: o.format.toUpperCase() }));

  return (
    <div>
      <PageHeader title={t(`nav.${category}`)} subtitle={t("conv.dropHint")}>
        <Button icon={FilePlus2} onClick={browse}>{t("common.add")}</Button>
        <Button icon={FolderPlus} onClick={browseFolder}>{t("common.addFolder")}</Button>
      </PageHeader>

      <Show when={needsFfmpeg() && !installed("ffmpeg")}>
        <div class="mb-4 flex items-start gap-3 rounded-card bg-warn-bg p-3 text-sm text-warn">
          <Icon icon={TriangleAlert} size={18} class="mt-0.5" />
          <div class="space-y-2">
            <div><b>{t("conv.needsFfmpeg")}</b> {t("cmp.ffWithout")}</div>
            <div class="flex flex-wrap items-center gap-2"><InstallButton id="ffmpeg" small /><Button small variant="subtle" onClick={goComponents}>{t("cmp.manage")}</Button></div>
          </div>
        </div>
      </Show>

      <Show when={needsOffice() && !installed("libreoffice")}>
        <div class="mb-4 flex items-start gap-3 rounded-card bg-warn-bg p-3 text-sm text-warn">
          <Icon icon={TriangleAlert} size={18} class="mt-0.5" />
          <div class="space-y-2">
            <div><b>{t("conv.needsOffice")}</b> {t("cmp.loWithout")}</div>
            <div class="flex flex-wrap items-center gap-2"><InstallButton id="libreoffice" small /><Button small variant="subtle" onClick={goComponents}>{t("cmp.manage")}</Button></div>
          </div>
        </div>
      </Show>

      <div class="grid gap-5 lg:grid-cols-[1fr_21rem]">
        <div class="min-w-0 space-y-4">
          <button
            class="card card-hover flex w-full flex-col items-center gap-2 border-dashed px-6 py-8 text-center"
            style={{ "border-color": dragging() ? "var(--accent)" : undefined, background: dragging() ? "var(--accent-subtle)" : undefined }}
            onClick={browse}
          >
            <Icon icon={Upload} size={28} class="text-accent-text" />
            <span class="font-medium">{t("conv.drop")}</span>
            <span class="text-xs text-fg3">{(caps()?.inputs ?? []).map((e) => e.toUpperCase()).join(" · ")}</span>
          </button>

          <Card>
            <div class="flex items-center justify-between border-b border-line px-4 py-2.5">
              <div class="text-sm font-semibold">{t("conv.files")} <span class="font-normal text-fg3">({files.length}{totalSize() ? ` · ${formatBytes(totalSize())}` : ""})</span></div>
              <div class="flex gap-1">
                <Show when={unsupported().length > 0}><Button variant="subtle" small onClick={() => setFiles((l) => l.filter((f) => f.supported))}>{t("common.remove")} ({unsupported().length})</Button></Show>
                <Show when={files.length > 0}><Button variant="subtle" small icon={Trash2} onClick={() => setFiles(reconcile([]))}>{t("common.removeAll")}</Button></Show>
              </div>
            </div>
            <Show when={files.length > 0} fallback={<EmptyState title={t("conv.empty")} />}>
              <div class="max-h-[22rem] divide-y divide-[var(--stroke)] overflow-y-auto">
                <For each={files}>
                  {(f) => (
                    <div class="flex items-center gap-3 px-4 py-2 text-sm">
                      <Icon icon={f.supported && compatible(f) ? Info : FileWarning} size={16} class={f.supported && compatible(f) ? "text-fg3" : "text-danger"} />
                      <div class="min-w-0 flex-1">
                        <div class="truncate" title={f.path}>{f.name}</div>
                        <div class="text-xs text-fg3">
                          {f.isDir ? "Folder" : formatBytes(f.size)}
                          <Show when={f.detail}> · {f.detail}</Show>
                          <Show when={!f.supported}> · <span class="text-danger">{f.reason ?? t("conv.unsupported")}</span></Show>
                          <Show when={f.supported && !compatible(f)}> · <span class="text-warn">{t("conv.cannot")} .{target()}</span></Show>
                        </div>
                      </div>
                      <Badge>{f.isDir ? "dir" : f.ext || "?"}</Badge>
                      <IconButton icon={X} tip={t("common.remove")} onClick={() => setFiles((l) => l.filter((x) => x.path !== f.path))} />
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </Card>

          <Show when={categoryTasks().length > 0}>
            <div class="space-y-2">
              <h3 class="px-1 text-sm font-semibold text-fg2">{t("nav.queue")}</h3>
              <For each={categoryTasks()}>{(task) => <TaskRow task={task} />}</For>
            </div>
          </Show>
        </div>

        <aside class="space-y-4">
          <Card>
            <Row title={t("conv.outputFormat")} stack>
              <Select value={target()} options={targetOptions()} onChange={setTarget} />
              <Show when={outputCap()}>
                {(c) => (
                  <div class="mt-2 flex flex-wrap items-center gap-2 text-xs text-fg2">
                    <Badge kind={c().lossy ? "warn" : "success"}>{c().lossy ? "Lossy" : "Lossless"}</Badge>
                    <Show when={c().note}><span>{c().note}</span></Show>
                  </div>
                )}
              </Show>
            </Row>
            <Show when={presets().length > 0}>
              <div class="border-t border-line">
                <Row title={t("conv.pickPreset")} stack>
                  <Select value={""} options={[{ value: "", label: t("conv.noPreset") }, ...presets().map((p) => ({ value: String(p.id), label: p.name }))]}
                    onChange={(v) => { const p = presets().find((x) => String(x.id) === v); if (p) applyPreset(p); }} />
                </Row>
              </div>
            </Show>
          </Card>

          <Card>
            <div class="border-b border-line px-4 py-2.5 text-sm font-semibold">{t("conv.options")}</div>
            <OptionsPanel category={category} target={target()} options={options} set={setOptions} ff={ff()} />
          </Card>

          <Card>
            <Row title={t("conv.outputFolder")} stack>
              <Segmented value={useCustom() ? "custom" : "same"} options={[{ value: "same", label: t("conv.sameFolder") }, { value: "custom", label: t("conv.custom") }]}
                onChange={async (v) => {
                  if (v === "same") { setUseCustom(false); return; }
                  const d = customDir() ?? (await pickFolder());
                  if (d) { setCustomDir(d); setUseCustom(true); }
                }} />
              <Show when={useCustom() && customDir()}>
                <div class="mt-2 flex items-center gap-2">
                  <span class="selectable min-w-0 flex-1 truncate text-xs text-fg2" title={customDir()!}>{customDir()}</span>
                  <Button small onClick={async () => { const d = await pickFolder(); if (d) setCustomDir(d); }}>{t("common.browse")}</Button>
                </div>
              </Show>
              <Show when={!useCustom() && !settings.sameFolder && settings.defaultOutDir}>
                <p class="mt-2 text-xs text-fg3">{settings.defaultOutDir}</p>
              </Show>
            </Row>
          </Card>

          <div class="flex gap-2">
            <Button variant="accent" class="flex-1" icon={Play} disabled={busy() || supported().length === 0} onClick={start}>
              {t("conv.start")} ({supported().length})
            </Button>
            <IconButton icon={Save} tip={t("conv.savePreset")} onClick={() => setPresetDialog(true)} />
          </div>

          <Show when={(caps()?.limitations ?? []).length > 0}>
            <Card class="p-4">
              <div class="mb-1.5 text-sm font-semibold">{t("conv.limits")}</div>
              <ul class="list-disc space-y-1 pl-4 text-xs text-fg2">
                <For each={caps()?.limitations ?? []}>{(l) => <li>{l}</li>}</For>
              </ul>
            </Card>
          </Show>
        </aside>
      </div>

      <Dialog open={presetDialog()} title={t("conv.savePreset")} onClose={() => setPresetDialog(false)}
        actions={<><Button onClick={() => setPresetDialog(false)}>{t("common.cancel")}</Button><Button variant="accent" disabled={!presetName().trim()} onClick={savePreset}>{t("common.save")}</Button></>}>
        <TextField value={presetName()} onChange={setPresetName} placeholder={t("preset.name")} onEnter={savePreset} />
        <p class="mt-2 text-xs text-fg3">{target().toUpperCase()}</p>
      </Dialog>
    </div>
  );
}

function OptionsPanel(props: { category: Category; target: string; options: Options; set: (fn: (o: Options) => void) => void; ff: FfStatus | null }) {
  const o = () => props.options;
  const put = <K extends keyof Options>(k: K, v: Options[K]) => props.set((d) => { d[k] = v; });
  const has = (enc: string) => !props.ff || props.ff.encoders.length === 0 || props.ff.encoders.includes(enc);
  const codecOpts = () => {
    const list = [{ value: "auto", label: "Auto" }];
    if (props.target === "webm") {
      list.push({ value: "vp9", label: "VP9" }, { value: "vp8", label: "VP8" });
    } else if (["mp4", "mkv", "mov", "avi", "3gp"].includes(props.target)) {
      list.push({ value: "h264", label: "H.264" }, { value: "h265", label: "H.265 / HEVC" });
      if (props.target === "mp4" || props.target === "mkv") list.push({ value: "vp9", label: "VP9" });
    }
    if (["mp4", "mkv", "webm"].includes(props.target)) list.push({ value: "av1", label: "AV1" });
    return list.filter((c) => c.value === "auto" || has({ h264: "libx264", h265: "libx265", vp9: "libvpx-vp9", vp8: "libvpx", av1: "libsvtav1" }[c.value]!) || (c.value === "av1" && has("libaom-av1")));
  };
  const fixedCodec = () => ["wmv", "flv", "mpeg", "gif"].includes(props.target);
  return (
    <div class="divide-y divide-[var(--stroke)]">
      <Switch>
        <Match when={props.category === "image"}>
          <Show when={props.target === "jpg"}>
            <Row title="Quality" stack><Slider value={o().quality ?? 85} min={1} max={100} onChange={(v) => put("quality", v)} format={(v) => `${v}%`} /></Row>
          </Show>
          <Show when={props.target === "png"}>
            <Row title="Compression" stack><Slider value={o().level ?? 6} min={1} max={9} onChange={(v) => put("level", v)} /></Row>
          </Show>
          <Row title="Resize (px)" desc="Keeps the aspect ratio" stack>
            <div class="grid grid-cols-2 gap-2">
              <NumberField value={o().width} min={1} max={16384} placeholder="Width" onChange={(v) => put("width", v)} />
              <NumberField value={o().height} min={1} max={16384} placeholder="Height" onChange={(v) => put("height", v)} />
            </div>
          </Row>
          <Row title="Rotate"><Select value={o().rotate ?? 0} options={[0, 90, 180, 270].map((v) => ({ value: v, label: `${v}°` }))} onChange={(v) => put("rotate", v)} /></Row>
          <Row title="Flip" stack>
            <div class="flex gap-4"><Checkbox checked={!!o().flipH} onChange={(v) => put("flipH", v)} label="Horizontal" /><Checkbox checked={!!o().flipV} onChange={(v) => put("flipV", v)} label="Vertical" /></div>
          </Row>
        </Match>
        <Match when={props.category === "video"}>
          <Show when={!fixedCodec()}>
            <Row title="Video codec"><Select value={o().videoCodec ?? "auto"} options={codecOpts()} onChange={(v) => put("videoCodec", v)} /></Row>
            <Row title="Quality (CRF)" desc="Lower is better quality, larger file" stack><Slider value={o().crf ?? 23} min={0} max={51} onChange={(v) => put("crf", v)} /></Row>
          </Show>
          <Row title="Resolution"><Select value={o().height ?? 0} options={heights.map((h) => ({ value: h, label: h ? `${h}p` : "Original" }))} onChange={(v) => put("height", v || undefined)} /></Row>
          <Row title="Frame rate"><Select value={o().fps ?? 0} options={fpsList.map((f) => ({ value: f, label: f ? `${f} fps` : props.target === "gif" ? "12 fps" : "Original" }))} onChange={(v) => put("fps", v || undefined)} /></Row>
          <Show when={props.target !== "gif"}>
            <Row title="Audio bitrate"><Select value={o().audioBitrate ?? 192} options={[96, 128, 192, 256, 320].map((v) => ({ value: v, label: `${v} kbps` }))} onChange={(v) => put("audioBitrate", v)} /></Row>
            <Row title="Audio track" desc="Number of the track to keep (1 = first)"><NumberField class="w-24" value={(o().audioTrack ?? 0) + 1} min={1} max={16} onChange={(v) => put("audioTrack", Math.max(0, (v ?? 1) - 1))} /></Row>
          </Show>
          <Row title="Rotate"><Select value={o().rotate ?? 0} options={[0, 90, 180, 270].map((v) => ({ value: v, label: `${v}°` }))} onChange={(v) => put("rotate", v)} /></Row>
          <TrimRows o={o()} put={put} />
        </Match>
        <Match when={props.category === "audio"}>
          <Show when={["mp3", "aac", "m4a", "ogg", "opus", "wma"].includes(props.target)}>
            <Row title="Bitrate"><Select value={o().audioBitrate ?? 192} options={[64, 96, 128, 160, 192, 256, 320].map((v) => ({ value: v, label: `${v} kbps` }))} onChange={(v) => put("audioBitrate", v)} /></Row>
          </Show>
          <Row title="Sample rate"><Select value={o().sampleRate ?? 0} options={[0, 22050, 44100, 48000, 96000].map((v) => ({ value: v, label: v ? `${v} Hz` : "Original" }))} onChange={(v) => put("sampleRate", v || undefined)} /></Row>
          <Row title="Channels"><Select value={o().channels ?? 0} options={[{ value: 0, label: "Original" }, { value: 1, label: "Mono" }, { value: 2, label: "Stereo" }]} onChange={(v) => put("channels", v || undefined)} /></Row>
          <Row title="Normalize volume" desc="EBU R128 loudness (−16 LUFS)"><Toggle checked={!!o().normalize} onChange={(v) => put("normalize", v)} /></Row>
          <TrimRows o={o()} put={put} />
        </Match>
        <Match when={props.category === "data"}>
          <Show when={["csv", "tsv"].includes(props.target)}>
            <Row title="Delimiter"><Select value={o().delimiter ?? ""} options={[{ value: "", label: "Automatic" }, { value: ",", label: "Comma ," }, { value: ";", label: "Semicolon ;" }, { value: "tab", label: "Tab" }, { value: "|", label: "Pipe |" }]} onChange={(v) => put("delimiter", v)} /></Row>
          </Show>
          <Show when={["json", "xml"].includes(props.target)}>
            <Row title="Pretty print"><Toggle checked={o().pretty !== false} onChange={(v) => put("pretty", v)} /></Row>
          </Show>
          <Show when={props.target === "xml"}>
            <Row title="Root element" stack><TextField value={o().xmlRoot ?? ""} placeholder="root" onChange={(v) => put("xmlRoot", v || undefined)} /></Row>
          </Show>
          <Row title="Detect numbers & booleans" desc="Applies to CSV / TSV input"><Toggle checked={o().inferTypes !== false} onChange={(v) => put("inferTypes", v)} /></Row>
          <Show when={props.target !== "xlsx"}>
            <Row title="UTF-8 BOM" desc="Helps Excel open CSV files"><Toggle checked={!!o().bom} onChange={(v) => put("bom", v)} /></Row>
          </Show>
        </Match>
        <Match when={props.category === "document"}>
          <p class="px-4 py-3 text-sm text-fg2">Documents are converted with LibreOffice and keep their layout as far as possible. Each file takes a few seconds.</p>
        </Match>
      </Switch>
    </div>
  );
}

function TrimRows(props: { o: Options; put: <K extends keyof Options>(k: K, v: Options[K]) => void }) {
  return (
    <Row title="Trim (seconds)" stack>
      <div class="grid grid-cols-2 gap-2">
        <NumberField value={props.o.start} min={0} step={0.1} placeholder="Start" onChange={(v) => props.put("start", v)} />
        <NumberField value={props.o.end} min={0} step={0.1} placeholder="End" onChange={(v) => props.put("end", v)} />
      </div>
    </Row>
  );
}

