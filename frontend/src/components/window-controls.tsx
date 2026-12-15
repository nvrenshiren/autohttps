import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import { toast } from "sonner";

export function WindowControls() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let current = true;
    const sync = () => {
      void getCurrentWindow().isMaximized().then((value) => {
        if (current) setMaximized(value);
      }).catch(() => { /* 窗口关闭期间 IPC 可能先断开。 */ });
    };
    sync();
    window.addEventListener("resize", sync);
    return () => {
      current = false;
      window.removeEventListener("resize", sync);
    };
  }, []);

  const run = (action: "minimize" | "toggleMaximize" | "close") => {
    void getCurrentWindow()[action]().catch(() => toast.error("窗口操作失败，请重试"));
  };
  const toggle = maximized ? "还原" : "最大化";

  return (
    <div className="window-controls flex self-stretch border-l border-border">
      <button type="button" title="最小化" aria-label="最小化" onClick={() => run("minimize")}><Minus /></button>
      <button type="button" title={toggle} aria-label={toggle} onClick={() => run("toggleMaximize")}>
        {maximized ? <Copy className="-scale-x-100" /> : <Square />}
      </button>
      <button type="button" title="关闭到托盘" aria-label="关闭到托盘" onClick={() => run("close")}><X /></button>
    </div>
  );
}
