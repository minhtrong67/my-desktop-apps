import { useEffect, useState } from "react";
import { closeWindow, isMaximized, minimize, onResize, toggleMaximize } from "../lib/win";

export default function TitleBar() {
  const [max, setMax] = useState(false);
  useEffect(() => {
    let off: (() => void) | undefined;
    let dead = false;
    const sync = () => isMaximized().then(setMax);
    sync();
    onResize(sync).then((f) => (dead ? f() : (off = f)));
    return () => {
      dead = true;
      off?.();
    };
  }, []);
  return (
    <div className="titlebar">
      <div className="brand" data-tauri-drag-region>
        <img src="/icon.svg" width={16} height={16} alt="" />
        <span>Fluent Cleaner</span>
      </div>
      <div className="drag" data-tauri-drag-region />
      <div className="caption">
        <button aria-label="Minimize" onClick={() => minimize()}>
          &#xE921;
        </button>
        <button aria-label={max ? "Restore" : "Maximize"} onClick={() => toggleMaximize()}>
          {max ? "\uE923" : "\uE922"}
        </button>
        <button className="close" aria-label="Close" onClick={() => closeWindow()}>
          &#xE8BB;
        </button>
      </div>
    </div>
  );
}
