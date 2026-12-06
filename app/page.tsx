import type { Metadata } from "next";
import { Decide } from "@/components/home/Decide";
import { Faq } from "@/components/home/Faq";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { HowItWorks } from "@/components/home/HowItWorks";
import { Ladder } from "@/components/home/Ladder";
import { Privacy } from "@/components/home/Privacy";
import { Problem } from "@/components/home/Problem";
import { Samples } from "@/components/home/Samples";
import { WhatYouGet } from "@/components/home/WhatYouGet";
import { getDict } from "@/lib/i18n/server";
import { findingText } from "@/lib/content/copy";
import { SAMPLES, sampleView } from "@/lib/fixtures/samples";

/** Page metadata follows the selected interface language. */
export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: `ClaimBack — ${d.common.cta}` };
}

export default async function Home() {
  const { d, lang } = await getDict();
  const cards = SAMPLES.map((s) => {
    const v = sampleView(s, lang);
    const f = v.findings[0];
    return {
      slug: s.slug,
      ...s.card,
      pdf: `/samples/${s.docs[0].file}`,
      sentence: v.explanation?.sentence ?? "",
      reason: f ? findingText(f, lang).title : "",
      quote: f?.quote ?? "",
    };
  });
  return (
    <>
      <Hero />
      <Problem />
      <HowItWorks />
      <WhatYouGet />
      <Decide d={d} />
      <Ladder />
      <Privacy d={d} />
      <Samples cards={cards} />
      <Faq />
      <FinalCta />
    </>
  );
}
