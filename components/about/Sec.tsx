/** One section: title (and optional kicker) in a left column, content on the right. */
export function Sec({
  id,
  kicker,
  title,
  children,
}: {
  id: string;
  kicker?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="ab-sec">
      <div className="ab-side">
        {kicker && <p className="eyebrow">{kicker}</p>}
        <h2 id={id} className="h3">
          {title}
        </h2>
      </div>
      <div className="ab-main">{children}</div>
    </section>
  );
}
