# Prompt for Claude Design: ClaimBack web app

Copy everything below the line into Claude Design.

---

You are the lead product designer for **ClaimBack**, a web app being built today for an AI hackathon (PromptWars × UDTech India). Use your most creative UI/UX skills. The result must feel **premium, professional and clean**: the kind of product a judge trusts in five seconds and remembers afterwards.

## 1. What ClaimBack is (read this first)

In India, about **₹30,000 crore of health insurance claims were rejected or cut in one year**. Rejection letters cite clauses most people can't read, and most families don't know they can appeal for free. So they give up and pay from their own pocket.

**ClaimBack fixes that in three steps:**
1. **Upload** the rejection letter, and optionally the policy document and the hospital discharge summary, as a phone photo or PDF.
2. **ClaimBack reads and checks it.**
   - Gemini reads the documents.
   - **Our own engine decides the case:** our classifier names the rejection reason, our clause search finds the matching line in the policy, and our rules engine checks it (for example the 5-year rule and the 3-year waiting limit).
   - Gemini then explains the result in simple words.
3. **The user gets their answer:**
   - a clear verdict;
   - what the letter means, in 2 lines;
   - up to 3 reasons the rejection may be wrong, each quoting the exact line from their own document;
   - a ready appeal letter;
   - the next step, with official complaint links and deadlines.

**One-line summary:** *"ClaimBack reads your insurance rejection letter, tells you in simple words whether it's fair, and writes your complaint letter for you."*

Users are ordinary Indian families, many reading on a phone, some more comfortable in Kannada or Hindi than English. The judges are hackathon reviewers who will open the live link and click **Try a sample case**.

## 2. Research first: go through 21st.dev completely

Before designing, browse **https://21st.dev** thoroughly: the home page, the community components, and the categories for heroes, backgrounds, text effects, buttons, cards, features, tabs, accordions, file upload, steppers and timelines, toggles, navigation bars, testimonials, FAQs, footers and loaders.

Shortlist the most eye-catching, well-animated React components that fit a calm, trustworthy, premium product. Good candidates:

| Use in ClaimBack | Kind of 21st.dev component to look for |
|---|---|
| Hero background | Subtle animated paths, grid, beams, or a soft spotlight that works in both themes |
| Hero headline | A text reveal or word rotate ("rejected → reviewed → recovered") |
| "How it works" | An animated stepper or timeline, a bento grid, or scroll-linked steps |
| Upload page | A drag-and-drop file upload with progress |
| Analysing state | A multi-step loader or progress with stage labels |
| Result verdict | A spotlight or glow card, an animated badge, a number ticker for amounts |
| "Why it may be wrong" | An expandable card or accordion with a highlighted quote |
| Complaint ladder | A vertical timeline or stepper with an "active" step |
| Navigation | A tubelight or pill navbar, plus a theme toggle and language switch |
| FAQ | An accordion |
| Sample cases | Hover-lift cards, or a marquee |

**Your first output is a table** listing every component you chose: its 21st.dev name and author, where it is used, and what you changed so it fits the ClaimBack style. Restyle everything to the palette below; nothing should look copy-pasted. Respect each component's licence.

## 3. Brand and colour

Use only **yellow, black, grey, white and cream white**. Yellow is the single accent. It means "action" and "your case is strong", and covers about 10% of any screen, never more. The app needs **both a light theme and a dark theme**, with a toggle in the navbar. Follow the user's system theme by default and remember their choice.

**Light theme**

| Token | Hex | Use |
|---|---|---|
| `bg` | `#FAF7F0` (cream white) | Page background |
| `surface` | `#FFFFFF` | Cards and inputs |
| `surface-2` | `#F2EEE4` | Subtle bands and wells |
| `line` | `#E4DED2` | Borders and dividers |
| `text` | `#121212` | Main text |
| `muted` | `#5F5F63` | Secondary text |
| `accent` | `#F5B700` | Buttons, highlights, active states |
| `accent-ink` | `#1A1400` | Text on yellow |

**Dark theme**

| Token | Hex | Use |
|---|---|---|
| `bg` | `#0F0F10` | Page background |
| `surface` | `#18181A` | Cards |
| `surface-2` | `#222225` | Raised elements |
| `line` | `#2E2E32` | Borders |
| `text` | `#F4F1E8` (cream white) | Main text |
| `muted` | `#A3A3A8` | Secondary text |
| `accent` | `#FFC83D` | Buttons, highlights |
| `accent-ink` | `#1A1400` | Text on yellow |

**Verdicts must use the palette, not red or green.** Each verdict always pairs colour with an icon and words, so it never relies on colour alone:

| Verdict | Look |
|---|---|
| **Strong case to appeal** | Solid yellow badge, check-shield icon |
| **Worth appealing** | Yellow outline badge, half-filled icon |
| **Rejection looks valid** | Grey badge, info icon. Kind wording, never blaming |

Contrast must meet WCAG AA in both themes. Check yellow on white carefully: on light surfaces, use yellow as a fill with dark text, not as text colour.

## 4. Typography and content size

- Choose **one distinctive display face and one highly readable text face**, both free (Google Fonts). Avoid fonts used by every SaaS landing page.
- They must work alongside **Noto Sans Kannada** and **Noto Sans Devanagari**, because the whole interface switches to ಕನ್ನಡ and हिंदी.
- **Medium-size content.** Body text is 17–18 px, with line length under about 70 characters. Headlines are confident but not shouting. Nothing tiny: the minimum is 14 px for labels.
- Copy rules:
  - Plain English, sentences of at most 15 words, active voice.
  - No legal jargon without a tap-to-explain tooltip (for example "PED = an illness you had before buying the policy").
  - Use sentence case. No all-caps labels.
- Content should be medium length: enough to understand the product easily, never a wall of text. At most 3 points per card; more goes behind "Show more".

## 5. Motion: Framer Motion and GSAP

- **GSAP with ScrollTrigger:** one signature moment on the home page. Suggested: as the user scrolls, a sample rejection letter visibly transforms into the result. The confusing clause gets highlighted, the plain-language line fades in, the verdict badge stamps on, and the appeal letter slides out. This is the page's memorable moment; keep the other sections calm.
- **Framer Motion:** interface feedback.
  - Page transitions; button press and hover.
  - Accordion and expand animations; layout animations for the navbar pill and theme toggle.
  - The verdict badge entrance; number tickers for rupee amounts.
  - The upload progress; the "Copied!" and "Letter downloaded" confirmations.
- **Analysing screen:** a 3-stage animated progress ("Reading your letter… Checking your policy… Writing your appeal…") that reassures rather than distracts.
- Durations of 200–600 ms, with smooth ease-out. No bouncing or flashy effects, nothing that feels like a game.
- **Respect `prefers-reduced-motion`:** replace scroll animations with simple fades, and show the final state immediately.

## 6. Pages to design

Design each page at **desktop 1440 px and mobile 390 px**, in **both themes**. Also design its loading, empty and error states.

### 6.1 Home (landing page)
It explains the project clearly to a first-time visitor and a judge. Suggested sections, in order:
1. **Navbar:** logo, How it works, Your rights, My cases, the language switch (EN / ಕನ್ನಡ / हिंदी), the theme toggle, and the button **Check my rejection**.
2. **Hero:**
   - Headline: "Insurance claim rejected? Let's check if it's fair."
   - Sub-line: "Upload the letter. We explain it in simple words, check it against your policy, and write your appeal."
   - Main button **Check my rejection**, second button **Try a sample case**.
   - Trust line: "Free · No sign-up · Files deleted after reading".
3. **The problem, in one strong number:** "₹30,000 crore of health claims were rejected or cut in India in one year. Most families never appeal." Add 2 supporting facts in smaller cards, and a "Source: IRDAI data via news reports" note.
4. **How it works:** 3 steps (Upload → We read and check → Get your appeal). This is where the GSAP scroll moment lives.
5. **What you get:** a realistic preview of the result page (verdict, meaning, reasons with quotes, letter).
6. **How ClaimBack decides:** a simple diagram showing that our classifier, clause search and rules engine make the decision, while Gemini only reads the documents and writes the explanation, "so the verdict is never made up". Make it understandable to non-technical people.
7. **Where to complain:** the 4-step ladder (Insurance company → IRDAI Bima Bharosa → Insurance Ombudsman → Consumer Commission via e-Jagriti), plus free legal aid from NALSA (15100). One short line each.
8. **Privacy:** no sign-up, files deleted after reading, Aadhaar and phone numbers hidden, a delete-case button.
9. **Sample cases:** 3 clickable cards (see 6.8).
10. **FAQ:** 5 questions. Is it free? Is it a lawyer? Will I win? Is my data safe? Which insurers does it work with?
11. **Footer:** the official links, the one-line disclaimer "ClaimBack is not a lawyer. It helps you understand and complain.", and "Built with Gemini and Supabase".

### 6.2 Check (upload) `/check`
- One calm screen. Three upload slots:
  - **Rejection letter**: required.
  - **Policy document**: optional, marked "better results".
  - **Hospital discharge summary**: optional, marked "better results".
- Each slot accepts a phone photo (with a camera option on mobile) or a PDF.
- Two optional amount fields: "How much did you claim?" and "How much did they pay?"
- One button: **Check my case**.
- Privacy line: "Files are deleted right after reading. Don't upload Aadhaar or bank details."

### 6.3 Analysing state
The 3-stage progress described in section 5. It takes about 20 seconds, and should feel fast and trustworthy.

### 6.4 Result `/case/[id]`, the most important screen
Show cards in this order, one idea per card:
1. **Verdict card:** the badge, one plain sentence (e.g. "They cut ₹45,000. Your policy does not support this cut."), a 🔊 **Read aloud** button, and a rupee bar showing claimed vs paid vs disputed.
2. **What their letter means:** 2 lines in plain words.
3. **Why this may be wrong:** up to 3 points. Each has a short explanation and a quoted line from the user's document with its page number. Tapping **See the line** opens a document viewer with that line highlighted in yellow.
4. **Your next step:** the single big action.
   - The appeal letter, in an editable preview.
   - Buttons: **Copy**, **Download PDF**, **Email it** (pre-filled to the grievance officer from the letter), **Share on WhatsApp**.
   - **I have sent it**, which starts the deadline tracker and offers **Add to calendar**.
5. **If they still say no:** a folded timeline of the next levels, each with an official link, "when to use", deadline and cost.
6. **Documents to attach:** a folded checklist.
7. The one-line disclaimer.

Design all three verdict variants: Strong, Worth appealing and Looks valid.

### 6.5 My cases `/cases`
- Case cards showing the insurer, the amount, a stage chip ("Letter sent", "Waiting for reply", "Ombudsman") and "Next deadline in N days".
- An empty state that invites the user to check a rejection.

### 6.6 Know your rights `/rights`
Six simple rule cards, each with "what it means for you" and an official source link:
1. After 5 years of continuous cover, they can't reject for "you didn't tell us" unless it's fraud.
2. The waiting period for old illnesses is at most 3 years.
3. Complaining to the insurance company is always free.
4. The Ombudsman is free, needs no lawyer, its decision binds the insurer, and it handles claims up to ₹50 lakh.
5. Use only official complaint websites.
6. Free legal aid is available on 15100.

### 6.7 Before you buy `/policy-check` (stretch page)
Upload a policy and see the 5 things most likely to get a claim rejected later: room-rent cap, waiting periods, consumables, sub-limits and co-pay.

### 6.8 Sample cases
Use the made-up insurer **"Suraksha Health Insurance Co. (demo)"** and made-up people only.
1. Rejected for "not disclosing diabetes" after 6 years; the treatment was appendicitis → **Strong case**.
2. A room-rent cut applied to the whole bill → **Worth appealing**.
3. Cosmetic surgery, clearly excluded → **Looks valid**.

## 7. Official links to show

| Name | Link / number |
|---|---|
| IRDAI Bima Bharosa | bimabharosa.irdai.gov.in · call 155255 |
| Insurance Ombudsman | cioins.co.in |
| Consumer Commission | e-jagriti.gov.in |
| National Consumer Helpline | consumerhelpline.gov.in · 1915 |
| Free legal aid (NALSA) | nalsa.gov.in · 15100 |

Show a small note: "Beware of fake complaint websites. Use only these official links."

## 8. Rules for the design

- **Premium and clean:**
  - Generous white space and a clear grid.
  - A consistent radius scale; soft, sparing depth.
  - Yellow only where it means something.
- **Creative:** don't produce a generic SaaS template. Use one memorable idea (the letter transforming into the result) and keep everything else disciplined.
- **No fake branding:** no real insurer logos or names, and no stock photos of sad patients. Use clean illustrations or abstract document visuals.
- **Accessibility:**
  - Visible keyboard focus.
  - Touch targets of at least 44 px.
  - AA contrast in both themes.
  - A skip link; labels on all inputs.
  - Never colour alone for meaning.
- **Implementation-ready:** the build stack is **Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Framer Motion + GSAP (ScrollTrigger)**, with lucide icons. Design with real, reusable components and name them.

## 9. What to deliver

1. The **21st.dev component table** (section 2).
2. **Design tokens** for both themes: colours, type scale, spacing, radius, shadows and motion durations, as CSS variables and a Tailwind config snippet.
3. **High-fidelity screens:** every page in section 6, desktop and mobile, light and dark, including loading, empty and error states and all three verdicts.
4. A **component list** with variants and states: buttons, badges, upload slot, verdict card, reason card, timeline, case card, navbar, theme toggle, language switch.
5. A **motion spec:** for each animation, the trigger, duration, easing and reduced-motion fallback. Include the GSAP scroll moment, broken into steps.
6. **Final copy** for every page, in plain English, ready to translate.

Start with the 21st.dev research and component table. Then the tokens. Then the Home and Result pages, which matter most. Then the rest.
