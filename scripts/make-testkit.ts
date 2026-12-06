/**
 * Builds the judges' test kit: 6 claim files (letter, policy, discharge summary, itemised bill) as PDFs in
 * public/test-kit/, plus manifest.json with the expected verdict for each.
 * Run: npm run make:testkit
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { TESTKIT } from "@/lib/fixtures/testkit";
import { docPdf } from "./pdf-doc";

async function main() {
  mkdirSync("public/test-kit", { recursive: true });
  for (const c of TESTKIT)
    for (const d of c.docs) {
      writeFileSync(`public/test-kit/${d.file}`, await docPdf(d.title, d.pages));
      console.log("wrote", `public/test-kit/${d.file}`);
    }
  const manifest = TESTKIT.map((c) => ({
    id: c.id,
    title: c.title,
    expect: c.expect,
    files: c.docs.map((d) => ({ kind: d.kind, file: `/test-kit/${d.file}` })),
  }));
  writeFileSync("public/test-kit/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
  console.log("wrote public/test-kit/manifest.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
