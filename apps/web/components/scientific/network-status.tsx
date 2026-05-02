"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

export function NetworkStatusIndicator() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const setIt = () => setOnline(navigator.onLine);
    setIt();
    window.addEventListener("online", setIt);
    window.addEventListener("offline", setIt);
    return () => {
      window.removeEventListener("online", setIt);
      window.removeEventListener("offline", setIt);
    };
  }, []);

  return (
    <span
      className="inline-flex items-center gap-1.5 text-[var(--text-xs)] text-[var(--fg-muted)]"
      aria-live="polite"
      role="status"
    >
      <span
        className={cn(
          "size-2 rounded-full",
          online ? "bg-[var(--green-500)]" : "bg-[var(--amber-500)]"
        )}
        aria-hidden
      />
      {online ? "Online" : "Offline"}
    </span>
  );
}
