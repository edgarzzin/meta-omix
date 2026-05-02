"use client";

import { useEffect } from "react";

export interface ShortcutConfig {
  key: string;
  meta?: boolean;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  preventDefault?: boolean;
}

export function useShortcut(cfg: ShortcutConfig, handler: (e: KeyboardEvent) => void) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const isMac = typeof navigator !== "undefined" && navigator.platform.toLowerCase().includes("mac");
      const cmd = isMac ? e.metaKey : e.ctrlKey;
      if (cfg.meta && !cmd) return;
      if (cfg.ctrl && !e.ctrlKey) return;
      if (cfg.shift && !e.shiftKey) return;
      if (cfg.alt && !e.altKey) return;
      if (e.key.toLowerCase() !== cfg.key.toLowerCase()) return;
      if (cfg.preventDefault !== false) e.preventDefault();
      handler(e);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cfg.key, cfg.meta, cfg.ctrl, cfg.shift, cfg.alt, cfg.preventDefault, handler]);
}
