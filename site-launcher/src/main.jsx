import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import css from "./styles.js";

const style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

// Bản build: tắt menu chuột phải (trừ ô nhập liệu), phím tải lại, in và zoom
if (!import.meta.env.DEV) {
  addEventListener("contextmenu", (e) => {
    if (!e.target.closest?.("input")) e.preventDefault();
  });
  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && ["r", "p", "u"].includes(k))) e.preventDefault();
  });
  addEventListener("wheel", (e) => e.ctrlKey && e.preventDefault(), { passive: false });
}

createRoot(document.getElementById("root")).render(<App />);
