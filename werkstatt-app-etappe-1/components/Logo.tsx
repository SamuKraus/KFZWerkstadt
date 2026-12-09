import { FIRMENNAME } from "@/lib/marke";

// Sechskant-Mutter mit H, daneben "HEK" und "AUTOSERVICE".
// Die Farben kommen aus CSS-Variablen und wechseln mit Hell und Dunkel.
export default function Logo({ groesse = 44 }: { groesse?: number }) {
  const s = groesse / 110; // Maßstab zum Original (Zeichen 110 px hoch)
  const hek = Math.round(84 * s);
  const auto = Math.max(9, Math.round(16 * s * 1.6)); // bei kleiner Größe etwas größer, damit lesbar
  return (
    <span className="logo" role="img" aria-label={FIRMENNAME} style={{ gap: Math.round(24 * s * 1.4) }}>
      <svg width={groesse} height={groesse} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <polygon points="50,2 93,27 93,73 50,98 7,73 7,27" fill="var(--logo-akzent)" />
        <rect x="30" y="28" width="12" height="44" fill="var(--logo-h)" />
        <rect x="58" y="28" width="12" height="44" fill="var(--logo-h)" />
        <rect x="30" y="44" width="40" height="12" fill="var(--logo-h)" />
      </svg>
      <span className="logo-text" aria-hidden="true">
        <span className="logo-hek" style={{ fontSize: hek, letterSpacing: -Math.round(2 * s * 10) / 10 }}>HEK</span>
        <span className="logo-auto" style={{ fontSize: auto, letterSpacing: Math.round(auto * 0.3 * 10) / 10 }}>AUTOSERVICE</span>
      </span>
    </span>
  );
}
