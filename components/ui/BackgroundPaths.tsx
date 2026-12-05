/** Kokonut UI "Background Paths", cut to 6 grey paths; one carries a yellow pulse on a 9 s loop (hidden under reduced motion). */
export function BackgroundPaths() {
  return (
    <svg className="paths" viewBox="0 0 1440 820" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-40 640 C 260 540, 420 760, 720 620 S 1180 420, 1480 520" />
      <path d="M-40 680 C 280 590, 440 800, 740 660 S 1200 470, 1480 570" />
      <path className="y" d="M-40 720 C 300 640, 460 840, 760 700 S 1220 520, 1480 620" />
      <path d="M-40 760 C 320 690, 480 880, 780 740 S 1240 570, 1480 670" />
      <path d="M-40 160 C 240 260, 520 60, 820 150 S 1240 260, 1480 120" />
      <path d="M-40 110 C 260 210, 540 20, 840 110 S 1260 220, 1480 80" />
    </svg>
  );
}
