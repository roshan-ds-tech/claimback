import type { Metadata } from "next";
import { AboutHero } from "@/components/about/AboutHero";
import { HowSection } from "@/components/about/HowSection";
import { TrustSection } from "@/components/about/TrustSection";
import { FeaturesSection } from "@/components/about/FeaturesSection";
import { PromptsSection } from "@/components/about/PromptsSection";
import { ArchitectureSection } from "@/components/about/ArchitectureSection";

export const metadata: Metadata = {
  title: "About ClaimBack: how it works",
  description:
    "ClaimBack helps Indian families challenge rejected health insurance claims: it reads the rejection letter, decides with fixed rules if it is fair, explains it in simple words, and files the complaint. How it works, in simple words and in technical detail.",
};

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
