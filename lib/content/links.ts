/** Official complaint routes. One place to update. Each was opened once on 5 Dec 2026 (see README). */
export const LINKS = {
  bimaBharosa: {
    name: "IRDAI Bima Bharosa",
    href: "https://bimabharosa.irdai.gov.in",
    label: "bimabharosa.irdai.gov.in",
    phone: "155255",
    tollFree: "1800 4254 732",
    email: "complaints@irdai.gov.in",
  },
  policyholder: {
    name: "IRDAI policyholder help",
    href: "https://policyholder.gov.in",
    label: "policyholder.gov.in",
  },
  irdai: { name: "IRDAI", href: "https://irdai.gov.in", label: "irdai.gov.in" },
  ombudsman: {
    name: "Insurance Ombudsman",
    href: "https://www.cioins.co.in",
    label: "cioins.co.in",
  },
  consumer: {
    name: "Consumer Commission (e-Jagriti)",
    href: "https://e-jagriti.gov.in",
    label: "e-jagriti.gov.in",
  },
  helpline: {
    name: "National Consumer Helpline",
    href: "https://consumerhelpline.gov.in",
    label: "consumerhelpline.gov.in",
    phone: "1915",
  },
  nalsa: { name: "Free legal aid (NALSA)", href: "https://nalsa.gov.in", label: "nalsa.gov.in", phone: "15100" },
} as const;

/** Above this disputed amount the Ombudsman can't take the case (D2). */
export const OMBUDSMAN_LIMIT = 50_00_000;

export type LinkKey = keyof typeof LINKS;
export const isLinkKey = (k: string): k is LinkKey => Object.hasOwn(LINKS, k);
/** The official site for a link key from the dictionaries (tests check every key exists); IRDAI if unknown. */
export const linkHref = (k: string) => (isLinkKey(k) ? LINKS[k].href : LINKS.irdai.href);
