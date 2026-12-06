import { Accent } from "@/components/ui/Accent";

/** A home-page section heading: small eyebrow, then the title with its highlighted phrase. */
export function SectionHead({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <div className="sec-head u-mb-0">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="h2">
        <Accent text={title} />
      </h2>
    </div>
  );
}
