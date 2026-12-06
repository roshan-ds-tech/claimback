import { LINKS } from "@/lib/content/links";
import type { Level } from "@/lib/types";

/**
 * Where a complaint from ClaimBack can go. Only these recipients are allowed:
 *   company      the grievance address the insurer itself printed on the letter (read from the upload)
 *   bima_bharosa IRDAI's complaints address
 *   ombudsman    one of the 17 Insurance Ombudsman offices (Council for Insurance Ombudsmen)
 * The portal never emails an address a user simply types in, so it can't be used to send mail anywhere else.
 */
export const IRDAI_EMAIL = LINKS.bimaBharosa.email;

export type OmbudsmanOffice = { id: string; city: string; covers: string };
/** Council for Insurance Ombudsmen offices (cioins.co.in). Address: bimalokpal.<id>@cioins.co.in */
export const OMBUDSMAN_OFFICES: OmbudsmanOffice[] = [
  { id: "ahmedabad", city: "Ahmedabad", covers: "Gujarat, Dadra & Nagar Haveli, Daman & Diu" },
  { id: "bengaluru", city: "Bengaluru", covers: "Karnataka" },
  { id: "bhopal", city: "Bhopal", covers: "Madhya Pradesh, Chhattisgarh" },
  { id: "bhubaneswar", city: "Bhubaneswar", covers: "Odisha" },
  { id: "chandigarh", city: "Chandigarh", covers: "Punjab, Haryana (part), Himachal Pradesh, J&K, Ladakh, Chandigarh" },
  { id: "chennai", city: "Chennai", covers: "Tamil Nadu, Puducherry" },
  { id: "delhi", city: "Delhi", covers: "Delhi, Haryana (Gurugram, Faridabad and nearby)" },
  {
    id: "guwahati",
    city: "Guwahati",
    covers: "Assam, Meghalaya, Manipur, Mizoram, Arunachal Pradesh, Nagaland, Tripura",
  },
  { id: "hyderabad", city: "Hyderabad", covers: "Andhra Pradesh, Telangana, Yanam" },
  { id: "jaipur", city: "Jaipur", covers: "Rajasthan" },
  { id: "ernakulam", city: "Kochi (Ernakulam)", covers: "Kerala, Lakshadweep, Mahe" },
  { id: "kolkata", city: "Kolkata", covers: "West Bengal, Sikkim, Andaman & Nicobar" },
  { id: "lucknow", city: "Lucknow", covers: "Uttar Pradesh (central and eastern districts)" },
  { id: "mumbai", city: "Mumbai", covers: "Goa, Mumbai Metropolitan Region (except Navi Mumbai and Thane)" },
  { id: "noida", city: "Noida", covers: "Uttarakhand, Uttar Pradesh (western districts)" },
  { id: "patna", city: "Patna", covers: "Bihar, Jharkhand" },
  { id: "pune", city: "Pune", covers: "Maharashtra (except Mumbai region), Navi Mumbai, Thane" },
];
const ombudsmanEmail = (id: string) => `bimalokpal.${id}@cioins.co.in`;

/** The made-up insurer used by the samples and the judges' test kit, plus reserved test domains. Never really emailed. */
export const isDemoAddress = (email: string) =>
  /@(suraksha-demo\.in|example\.(com|org|net|in)|[^@]+\.test)$/i.test(email.trim());

const EMAIL = /^[^\s@<>(),;:"]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
export const validEmail = (s: string | null | undefined): s is string =>
  Boolean(s && s.length <= 200 && EMAIL.test(s.trim()));

export type Recipient = { level: Level; to: string; label: string; office?: string; demo: boolean };

/** The one address a complaint at this level goes to, or an error code. */
/** A case about the made-up demo insurer: nothing about it is ever emailed to a real office, at any level. */
const isDemoCase = (c: { grievance_email: string | null; insurer: string | null }) =>
  isDemoAddress(c.grievance_email ?? "") || /\(demo\)|suraksha health insurance/i.test(c.insurer ?? "");

export function recipientFor(
  level: Level,
  c: { grievance_email: string | null; insurer: string | null },
  officeId?: string | null,
): Recipient | { error: "no_insurer_email" | "bad_office" } {
  const demo = isDemoCase(c);
  if (level === "company") {
    const to = c.grievance_email?.trim().toLowerCase();
    if (!validEmail(to)) return { error: "no_insurer_email" };
    return { level, to, label: `${c.insurer ?? "Insurer"} grievance officer`, demo: demo || isDemoAddress(to) };
  }
  if (level === "bima_bharosa") return { level, to: IRDAI_EMAIL, label: "IRDAI (Bima Bharosa)", demo };
  const office = OMBUDSMAN_OFFICES.find((o) => o.id === officeId);
  if (!office) return { error: "bad_office" };
  return {
    level,
    to: ombudsmanEmail(office.id),
    label: `Insurance Ombudsman, ${office.city}`,
    office: office.id,
    demo,
  };
}

export const EVENT_FOR: Record<Level, "sent_to_company" | "sent_to_irdai" | "sent_to_ombudsman"> = {
  company: "sent_to_company",
  bima_bharosa: "sent_to_irdai",
  ombudsman: "sent_to_ombudsman",
};

export function complaintSubject(
  level: Level,
  c: { claim_number: string | null; policy_number: string | null; insurer: string | null },
) {
  const ids = [c.claim_number && `Claim No. ${c.claim_number}`, c.policy_number && `Policy No. ${c.policy_number}`]
    .filter(Boolean)
    .join(", ");
  const head =
    level === "company"
      ? "Grievance: request to review claim rejection"
      : level === "bima_bharosa"
        ? `Complaint against ${c.insurer ?? "insurer"}: claim rejection`
        : `Complaint to the Insurance Ombudsman against ${c.insurer ?? "insurer"}`;
  return ids ? `${head} (${ids})` : head;
}
