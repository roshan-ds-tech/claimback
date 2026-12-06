/**
 * Seeds `reason_examples` with our labelled rejection reasons, embedded by our model (gte-small, 384 dims).
 * Run: npm run seed:examples   (reads .env.local)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { embed, toVector } from "@/lib/engine/embed";
import { REASON_EXAMPLES } from "@/lib/fixtures/reason-examples";
import { supabaseAdmin } from "../lib/supabase/admin";

async function main() {
  const rows = Object.entries(REASON_EXAMPLES).flatMap(([reason_type, texts]) =>
    texts.map((text) => ({ reason_type, text })),
  );
  console.log(`Embedding ${rows.length} examples with gte-small…`);
  const vectors: number[][] = [];
  for (let i = 0; i < rows.length; i += 32) vectors.push(...(await embed(rows.slice(i, i + 32).map((r) => r.text))));
  const sb = supabaseAdmin();
  const { error } = await sb.from("reason_examples").upsert(
    rows.map((r, i) => ({ ...r, embedding: toVector(vectors[i]) })),
    { onConflict: "text" },
  );
  if (error) throw error;

  // Sanity check: each example's nearest neighbours should vote for its own type.
  let right = 0;
  for (let i = 0; i < rows.length; i += 9) {
    const { data } = await sb.rpc("match_reasons", { query: toVector(vectors[i]), k: 5 });
    if ((data ?? [])[0]?.reason_type === rows[i].reason_type) right++;
  }
  console.log(
    `Seeded ${rows.length} examples. Spot check: ${right}/${Math.ceil(rows.length / 9)} nearest-neighbour matches.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
