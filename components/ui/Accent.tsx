/** Sets the last word of a heading in the editorial serif italic (no-op styling for Kannada and Hindi). */
export function Accent({ text }: { text: string }) {
  const i = text.trimEnd().lastIndexOf(" ");
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i + 1)}
      <span className="serif-i">{text.slice(i + 1)}</span>
    </>
  );
}
