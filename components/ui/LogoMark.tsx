/**
 * The ClaimBack mark: a shield holding a health claim document (cross, folded yellow corner) with a yellow sweep
 * that breaks out of the shield on the left. The gap around the sweep is a mask, so the mark sits cleanly on any
 * background (glass navbar included). The tab icons (public/icon.svg, favicon.ico) are a bold version of it on a
 * yellow tile, made by scripts/make-favicons.ts.
 */
const SHIELD =
  "M32 5.5C39.5 9.8 46.5 11.5 53.5 11.5V29.5C53.5 43.5 45 53.2 32 58.5C19 53.2 10.5 43.5 10.5 29.5V11.5C17.5 11.5 24.5 9.8 32 5.5Z";
const DOC = "M23.5 17H35.5L42.5 24V42Q42.5 45 39.5 45H23.5Q20.5 45 20.5 42V20Q20.5 17 23.5 17Z";
const FOLD = "M35.5 17L42.5 24H38Q35.5 24 35.5 21.5Z";
const CROSS = "M25.9 22.2h2.6v2.5h2.5v2.6h-2.5v2.5h-2.6v-2.5h-2.5v-2.6h2.5Z";
const LINES = "M24.8 34.3H38.2M24.8 39.2H34";
const SWEEP =
  "M15.5 30.5C6.2 39.6 10.4 50.6 24.6 51.6C31 52 37.6 50.4 44.5 47C37.4 48.6 31.2 49.2 25.4 48.6C16.2 47.6 12.2 40.2 15.5 30.5Z";

const ink = { stroke: "var(--text)" };

export function LogoMark({
  size = 32,
  id = "cb-mark",
  className = "",
}: {
  size?: number;
  id?: string;
  className?: string;
}) {
  const mask = `${id}-cut`;
  return (
    <svg
      className={`cb-mark ${className}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80">
          <rect x="-8" y="-8" width="80" height="80" fill="#fff" />
          <path d={SWEEP} fill="#000" stroke="#000" strokeWidth={3.6} strokeLinejoin="round" />
        </mask>
      </defs>
      <g mask={`url(#${mask})`} strokeLinejoin="round">
        <path d={SHIELD} strokeWidth={3} style={ink} />
        <path d={DOC} strokeWidth={2.6} style={ink} />
        <path d={FOLD} className="u-fill-accent" />
        <path d={CROSS} className="u-fill-text" />
        <path d={LINES} strokeWidth={2.6} strokeLinecap="round" style={ink} />
      </g>
      <path d={SWEEP} className="u-fill-accent" />
    </svg>
  );
}
