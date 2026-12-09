"use client";

import { useEffect, useState } from "react";

type Modus = "auto" | "hell" | "dunkel";
const KEY = "theme";

function anwenden(m: Modus) {
  const el = document.documentElement;
  if (m === "auto") el.removeAttribute("data-theme");
  else el.setAttribute("data-theme", m === "hell" ? "light" : "dark");
}

export default function ThemeToggle() {
  const [modus, setModus] = useState<Modus>("auto");

  useEffect(() => {
    try {
      const v = localStorage.getItem(KEY);
      if (v === "hell" || v === "dunkel") setModus(v);
    } catch {
      /* Speicher nicht verfügbar: dann bleibt es bei "Automatisch" */
    }
  }, []);

  function aendern(m: Modus) {
    setModus(m);
    anwenden(m);
    try {
      if (m === "auto") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, m);
    } catch {
      /* ignorieren */
    }
  }

  return (
    <label className="themewahl">
      <span>Darstellung</span>
      <select value={modus} onChange={(e) => aendern(e.target.value as Modus)}>
        <option value="auto">Automatisch</option>
        <option value="hell">Hell</option>
        <option value="dunkel">Dunkel</option>
      </select>
    </label>
  );
}
