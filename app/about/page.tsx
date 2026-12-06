import { getDict } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { AboutHero } from "@/components/about/AboutHero";
import { HowSection } from "@/components/about/HowSection";
import { TrustSection } from "@/components/about/TrustSection";
import { FeaturesSection } from "@/components/about/FeaturesSection";
import { PromptsSection } from "@/components/about/PromptsSection";
import { ArchitectureSection } from "@/components/about/ArchitectureSection";

/** Localized browser title for the active language. */
export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: d.pageCopy.metaAbout };
}

/** About: what ClaimBack is, in simple words for people and in detail for technical and AI reviewers. */
export default function AboutPage() {
  return (
    <div className="plain-cards">
      <article className="wrap ab">
        <AboutHero />
        <HowSection />
        <TrustSection />
        <FeaturesSection />
        <PromptsSection />
        <hr className="divider" />
        <ArchitectureSection />
      </article>
    </div>
  );
}
