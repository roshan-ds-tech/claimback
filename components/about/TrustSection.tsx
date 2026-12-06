import { Sec } from "./Sec";

/** Why the answer can be trusted: the rules decide, not the AI. */
export function TrustSection() {
  return (
    <Sec id="ab-trust" title="Why the answer can be trusted">
      <p className="ab-trust">
        <b>AI reads and writes. Rules decide.</b> Gemini turns the documents into text and explains the result in simple
        words. The verdict itself comes from fixed rules based on IRDAI regulations, so the same papers always get the
        same answer, and every reason points to a real line in the family’s own documents.
      </p>
    </Sec>
  );
}
