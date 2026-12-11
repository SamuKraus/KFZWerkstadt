"use client";

import { useState, type FormEvent } from "react";
import { supabase, type Kategorie, type Teil } from "@/lib/supabase";

function Zeile({ k, anzahl, onChange }: { k: Kategorie; anzahl: number; onChange: () => void }) {
  const [name, setName] = useState(k.name);
  const [edit, setEdit] = useState(false);
  const [loeschen, setLoeschen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  async function speichern() {
    setFehler("");
    const n = name.trim();
    if (!n) return setFehler("Bitte einen Namen eintragen.");
    setBusy(true);
    const { data, error } = await supabase.from("kategorien").update({ name: n }).eq("id", k.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) {
      return setFehler(error?.code === "23505" ? "Diese Kategorie gibt es schon." : "Speichern hat nicht geklappt.");
    }
    setEdit(false);
    onChange();
  }

  async function weg() {
    setBusy(true);
    setFehler("");
    const { data, error } = await supabase.from("kategorien").delete().eq("id", k.id).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) return setFehler("Löschen hat nicht geklappt.");
    onChange();
  }

  return (
    <div className="pos">
      <div style={{ flex: "1 1 220px" }}>
        {edit ? (
          <div className="row">
            <input aria-label="Name der Kategorie" value={name} onChange={(e) => setName(e.target.value)} style={{ maxWidth: 280 }} />
            <button className="primary" disabled={busy} onClick={speichern}>Speichern</button>
            <button onClick={() => { setEdit(false); setName(k.name); setFehler(""); }}>Abbrechen</button>
          </div>
        ) : (
          <div>
            <strong>{k.name}</strong> <span className="muted">· {anzahl} {anzahl === 1 ? "Teil" : "Teile"}</span>
          </div>
        )}
        {loeschen && (
          <div className="warnbox" style={{ marginTop: 8 }}>
            <div>
              Kategorie <strong>{k.name}</strong> löschen?
              {anzahl > 0 ? ` Die ${anzahl === 1 ? "1 Teil" : `${anzahl} Teile`} bleiben erhalten und haben dann keine Kategorie.` : ""}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="danger" disabled={busy} onClick={weg}>Ja, löschen</button>
              <button onClick={() => setLoeschen(false)}>Abbrechen</button>
            </div>
          </div>
        )}
        {fehler && <p className="error">{fehler}</p>}
      </div>
      {!edit && !loeschen && (
        <div className="row">
          <button onClick={() => setEdit(true)}>Umbenennen</button>
          <button className="danger" onClick={() => setLoeschen(true)}>Löschen</button>
        </div>
      )}
    </div>
  );
}

export default function KategorienVerwaltung({
  kategorien,
  teile,
  onChange,
  onSchliessen,
}: {
  kategorien: Kategorie[];
  teile: Teil[];
  onChange: () => void;
  onSchliessen: () => void;
}) {
  const [neu, setNeu] = useState("");
  const [fehler, setFehler] = useState("");
  const [busy, setBusy] = useState(false);

  async function anlegen(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    const n = neu.trim();
    if (!n) return setFehler("Bitte einen Namen eintragen.");
    setBusy(true);
    const { error } = await supabase.from("kategorien").insert({ name: n });
    setBusy(false);
    if (error) return setFehler(error.code === "23505" ? "Diese Kategorie gibt es schon." : "Anlegen hat nicht geklappt.");
    setNeu("");
    onChange();
  }

  const sortiert = [...kategorien].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="card">
      <div className="spread">
        <h2 style={{ margin: 0, fontSize: 18 }}>Kategorien</h2>
        <button onClick={onSchliessen}>Schließen</button>
      </div>
      <form onSubmit={anlegen} className="row" style={{ marginTop: 12 }}>
        <input aria-label="Neue Kategorie" placeholder="Neue Kategorie, z. B. Auspuff" value={neu} onChange={(e) => setNeu(e.target.value)} style={{ maxWidth: 320 }} />
        <button className="primary" disabled={busy}>Hinzufügen</button>
      </form>
      {fehler && <p className="error">{fehler}</p>}
      {sortiert.length === 0 && <div className="muted" style={{ marginTop: 8 }}>Noch keine Kategorien.</div>}
      {sortiert.map((k) => (
        <Zeile key={k.id} k={k} anzahl={teile.filter((t) => t.kategorie_id === k.id).length} onChange={onChange} />
      ))}
    </div>
  );
}
