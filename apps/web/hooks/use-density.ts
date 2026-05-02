"use client";

import { useEffect, useState } from "react";

export type Density = "compact" | "comfortable" | "spacious";

const KEY = "metaomix.density";

export function useDensity(): [Density, (v: Density) => void] {
  const [density, setDensity] = useState<Density>("comfortable");

  useEffect(() => {
    const stored = (localStorage.getItem(KEY) as Density | null) ?? "comfortable";
    setDensity(stored);
    document.documentElement.setAttribute("data-density", stored);
  }, []);

  const update = (v: Density) => {
    localStorage.setItem(KEY, v);
    document.documentElement.setAttribute("data-density", v);
    setDensity(v);
  };

  return [density, update];
}
