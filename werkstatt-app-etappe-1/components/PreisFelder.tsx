"use client";

import { euroPreis, preisProEinheit } from "@/lib/einheit";

// Eingabe des Einkaufspreises. Bei Liter, Gramm usw. kann der Preis eines ganzen Gebindes
// (z. B. 5-Liter-Kanister) eingetragen werden, die App rechnet den Preis pro Einheit selbst aus.
export default function PreisFelder({
  id,
  einheit,
  preis,
  setPreis,
  gebinde,
  setGebinde,
}: {
  id: string;
  einheit: string;
  preis: string;
  setPreis: (v: string) => void;
  gebinde: string;
  setGebinde: (v: string) => void;
}) {
  const stueck = einheit === "Stück";
  const mitGebinde = !stueck && gebinde.trim() !== "";
  const r = preisProEinheit(einheit, preis, gebinde);
  return (
    <>
      {!stueck && (
        <div>
          <label htmlFor={`${id}-gb`}>Inhalt eines Gebindes in {einheit} (optional)</label>
          <input id={`${id}-gb`} inputMode="decimal" placeholder={einheit === "Liter" ? "z. B. 5 für einen 5-Liter-Kanister" : "z. B. 1000"} value={gebinde} onChange={(e) => setGebinde(e.target.value)} />
        </div>
      )}
      <div>
        <label htmlFor={`${id}-pr`}>
          {stueck ? "Einkaufspreis in Euro *" : mitGebinde ? "Preis pro Gebinde in Euro *" : `Preis pro ${einheit} in Euro *`}
        </label>
        <input id={`${id}-pr`} inputMode="decimal" placeholder="z. B. 39,90" value={preis} onChange={(e) => setPreis(e.target.value)} />
        {mitGebinde && r.preis !== null && (
          <div className="muted" style={{ marginTop: 4 }}>= {euroPreis.format(r.preis)} pro {einheit}</div>
        )}
      </div>
    </>
  );
}
