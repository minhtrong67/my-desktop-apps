const { invoke, convertFileSrc } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const { open } = window.__TAURI__.dialog;
const autostart = window.__TAURI__.autostart;

const THEME_LABEL = { light: "Sáng", dark: "Tối" };
const $ = (sel, root = document) => root.querySelector(sel);

let state = null;
let toastTimer = null;

// ───── Render ─────
function render(snap) {
  state = snap;
  const { theme, config, mica } = snap;

  document.documentElement.classList.toggle("solid", !mica);
  $("#statusText").textContent = `Windows đang ở giao diện ${THEME_LABEL[theme]}`;

  for (const card of document.querySelectorAll(".card")) {
    const t = card.dataset.theme;
    const path = config[t];
    const preview = $(".preview", card);
    const img = $("img", preview);
    const meta = $("[data-meta]", card);

    card.classList.toggle("active", t === theme);
    $(".badge", card).hidden = t !== theme;
    $('[data-action="clear"]', card).disabled = !path;
    $('[data-action="pick"]', card).textContent = path ? "Đổi ảnh…" : "Chọn ảnh…";

    if (path) {
      const src = convertFileSrc(path);
      if (img.dataset.src !== src) {
        img.dataset.src = src;
        img.onload = () => { meta.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`; };
        img.onerror = () => { meta.textContent = "Không đọc được ảnh"; };
        img.src = src;
      }
      img.hidden = false;
      preview.dataset.empty = "false";
    } else {
      img.hidden = true;
      img.removeAttribute("src");
      delete img.dataset.src;
      preview.dataset.empty = "true";
      meta.textContent = "Chưa có ảnh cho giao diện này";
    }
  }

  setSwitch($("#autoSwitch"), config.auto_switch);
  $("#fit").value = config.fit;
}

function setSwitch(el, on) { el.setAttribute("aria-checked", String(on)); }

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 4000);
}

async function run(fn) {
  try { return await fn(); }
  catch (err) { toast(String(err)); }
}

// ───── Actions ─────
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const theme = btn.closest(".card").dataset.theme;

  if (btn.dataset.action === "pick") {
    run(async () => {
      const file = await open({
        multiple: false,
        directory: false,
        title: `Chọn wallpaper cho giao diện ${THEME_LABEL[theme]}`,
        filters: [{ name: "Ảnh", extensions: ["jpg", "jpeg", "png", "bmp"] }],
      });
      if (!file) return;
      render(await invoke("set_wallpaper", { theme, source: file }));
    });
  } else if (btn.dataset.action === "clear") {
    run(async () => render(await invoke("clear_wallpaper", { theme })));
  }
});

$("#autoSwitch").addEventListener("click", () => {
  const next = $("#autoSwitch").getAttribute("aria-checked") !== "true";
  run(async () => render(await invoke("set_auto_switch", { enabled: next })));
});

$("#autostart").addEventListener("click", () => {
  const next = $("#autostart").getAttribute("aria-checked") !== "true";
  run(async () => {
    await (next ? autostart.enable() : autostart.disable());
    setSwitch($("#autostart"), await autostart.isEnabled());
  });
});

$("#fit").addEventListener("change", (e) => {
  run(async () => render(await invoke("set_fit", { fit: e.target.value })));
});

$("#applyNow").addEventListener("click", () => {
  run(async () => {
    await invoke("apply_now");
    toast("Đã áp dụng wallpaper");
  });
});

// ───── Reveal highlight ─────
document.addEventListener("pointermove", (e) => {
  const el = e.target.closest(".reveal");
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--x", `${e.clientX - r.left}px`);
  el.style.setProperty("--y", `${e.clientY - r.top}px`);
});

// ───── Init ─────
(async () => {
  await run(async () => {
    render(await invoke("get_state"));
    setSwitch($("#autostart"), await autostart.isEnabled());
  });
  // Windows đổi Sáng/Tối → làm mới trạng thái
  await listen("theme-changed", async () => render(await invoke("get_state")));
})();
