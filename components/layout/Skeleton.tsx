/** Shown instantly while a dynamic page loads (Next.js loading.tsx), so navigation never feels stuck. */
export function PageSkeleton({ cards = 3, label }: { cards?: number; label: string }) {
  return (
    <div className="wrap sk-page" role="status" aria-live="polite" aria-label={label}>
      <span className="sk sk-eyebrow" />
      <span className="sk sk-title" />
      <span className="sk sk-line" />
      <div className="sk-grid">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="sk-card">
            <span className="sk sk-chip" />
            <span className="sk sk-line" />
            <span className="sk sk-line short" />
            <span className="sk sk-bar" />
          </div>
        ))}
      </div>
    </div>
  );
}
