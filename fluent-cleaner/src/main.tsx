import React from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";
import App from "./App";
import { SettingsProvider } from "./lib/settings";
import { AppProvider } from "./lib/app";

// Native-feeling desktop app: no browser context menu.
window.addEventListener("contextmenu", (e) => {
  if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <SettingsProvider>
      <AppProvider>
        <App />
      </AppProvider>
    </SettingsProvider>
  </React.StrictMode>,
);
