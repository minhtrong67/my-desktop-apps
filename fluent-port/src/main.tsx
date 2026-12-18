import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Native-app feel: no browser context menu in production builds (inputs keep theirs).
if (import.meta.env.PROD) {
  document.addEventListener("contextmenu", (e) => {
    if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
  });
}

createRoot(document.getElementById("root")!).render(<App />);
