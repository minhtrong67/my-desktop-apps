import { render } from "@solidjs/web";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./index.css";

// One bundle, several windows. Each window loads only the code it needs.
async function boot() {
  let label = "main";
  try { label = getCurrentWindow().label; } catch { /* plain browser (vite dev) */ }
  const mod = label.startsWith("overlay-")
    ? await import("./windows/Overlay")
    : label.startsWith("pin-")
      ? await import("./windows/Pin")
      : label === "editor"
        ? await import("./windows/Editor")
        : await import("./windows/Home");
  const App = mod.default;
  render(() => <App />, document.getElementById("root")!);
}
void boot();
