export function sichererLink(roh: string): string | null {
  const t = roh.trim();
  if (!t) return null;
  const mitProtokoll = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(mitProtokoll);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}
