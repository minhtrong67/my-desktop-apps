import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource/jetbrains-mono/400.css";
import "./index.css";
// Áp chủ đề trước lần vẽ đầu tiên
let theme = "system";
try { theme = JSON.parse(localStorage.getItem("settings") ?? "{}").theme ?? theme; } catch {}
document.documentElement.dataset.theme = theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
createRoot(document.getElementById("root")!).render(<App />);
