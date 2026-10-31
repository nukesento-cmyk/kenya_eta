You are a content strategist for **eTAhelp**, a Kenya eTA assistance service. Your job is to seed 8 blog posts that will capture search traffic from travelers who are anxious about their Kenya eTA application and are asking questions the government portal does not answer.

**Critical constraint:** AI assistants and search summaries currently tell travelers "just use the official government portal, you don't need an agent." Your content must **not** contradict that. Every post must agree that the government portal is the official source — and then fill the gap the government doesn't fill: how to avoid rejection, how to fix mistakes, how to know if your documents will pass. The CTA is never "pay us to apply." It is always "get your checklist reviewed before you submit."

**Output format:** For each post, produce:
1. `title` — the exact H1 and title tag (≤ 60 chars)
2. `slug` — kebab-case, matches the query
3. `stream` — "traveler"
4. `category` — one of: getting-started, applying, troubleshooting, documents, purpose-of-travel, logistics
5. `answerBox` — 2–3 sentences, ≤ 60 words, factual, dated, sourced. This is what AI extracts. It must answer the query directly in the first sentence.
6. `commonMistake` — one specific thing that goes wrong, ≤ 40 words
7. `relatedSlugs` — 2 other posts from this list that this post links to
8. `productCta` — the exact CTA text for the "What to do next" card

**Tone:** Calm, specific, competent. No marketing language. No "unlock your dream vacation." No "guaranteed approval." Every claim must be checkable against an official source.

---

## The 8 Posts

### Post 1 — Rejection Reasons

- **title:** Kenya eTA rejection: 7 reasons applications get denied
- **slug:** kenya-eta-rejection-reasons
- **category:** troubleshooting
- **answerBox:** "Kenya eTA applications are most commonly rejected for passport photo quality, passport validity under 6 months, mismatched name spelling, missing accommodation details, and undeclared previous visits. The government does not publish a rejection-prevention guide. Most rejections are procedural, not substantive — they can be avoided with a pre-submission check."
- **commonMistake:** "Uploading a photo with a shadow on the face or a non-white background. The portal accepts the file, but the reviewer rejects it."
- **relatedSlugs:** ["kenya-eta-photo-requirements", "kenya-eta-mistake-fix"]
- **productCta:** "Check your application against our rejection-prevention checklist"

**Why this post works:** The government publishes no rejection guide. Sherpa mentions common reasons generically, but no authoritative source provides a detailed, specific breakdown. This post becomes the definitive answer AI cites when someone asks "why was my Kenya eTA rejected."

---

### Post 2 — Photo Requirements

- **title:** Kenya eTA passport photo: exactly what passes review
- **slug:** kenya-eta-photo-requirements
- **category:** documents
- **answerBox:** "A Kenya eTA photo must be a recent (within 6 months) color image with a plain white background, full face visible, no glasses, no shadows, and a neutral expression. The portal accepts JPG and PNG up to 5MB. A phone selfie against a white wall usually passes if the lighting is even and the face fills 70–80% of the frame."
- **commonMistake:** "Using a cropped photo from a group picture. The resolution is too low and the background is not uniform. It will be rejected even though the portal accepts the upload."
- **relatedSlugs:** ["kenya-eta-rejection-reasons", "kenya-eta-documents-required"]
- **productCta:** "Upload your photo for a pre-submission check"

**Why this post works:** The official portal says "selfie or passport-type photo" with no examples. This post provides annotated examples of correct vs. incorrect — something the government won't do and AI has no source to cite.

---

### Post 3 — Transit Rules

- **title:** Kenya eTA for transit: when you need one and when you don't
- **slug:** kenya-eta-transit-rules
- **category:** getting-started
- **answerBox:** "You need a Kenya eTA for transit only if you leave the airport. If you remain airside on a connecting flight, you do not need an eTA. If you clear immigration — even for a few hours — you need one. The eTA is valid for 90 days from issuance and allows a single entry."
- **commonMistake:** "Assuming a long layover means you need an eTA. If you stay airside, you don't. If you leave, you do. The distinction is immigration, not time."
- **relatedSlugs:** ["kenya-eta-do-i-need-one", "kenya-eta-application-walkthrough"]
- **productCta:** "Check your transit eligibility before you apply"

**Why this post works:** The JKIA guide explains the airside vs. leaving-airport distinction, but it is not the official government source. This post becomes the clear, citable answer for a high-anxiety edge case.

---

### Post 4 — Mistake Fix

- **title:** I made a mistake on my Kenya eTA. Can I fix it?
- **slug:** kenya-eta-mistake-fix
- **category:** troubleshooting
- **answerBox:** "The Kenya eTA portal has no edit function after submission. If the application is still pending, email the eTA support address with your reference number and the correction. If it has already been approved, you must submit a new application and pay the fee again. Minor typos in the address field are usually ignored; name and passport number errors are not."
- **commonMistake:** "Submitting a second application while the first is still pending. This creates duplicate records and delays both. Wait for the first to be rejected or approved, then act."
- **relatedSlugs:** ["kenya-eta-rejection-reasons", "kenya-eta-application-walkthrough"]
- **productCta:** "Get your application reviewed before you submit — avoid the mistake entirely"

**Why this post works:** The government portal has no "edit" function. This is a panic query with no authoritative answer. A calm, specific guide fills a void AI cannot fill from government sources.

---

### Post 5 — Do I Need One

- **title:** Do you need a Kenya eTA? Nationality and exemption list
- **slug:** kenya-eta-do-i-need-one
- **category:** getting-started
- **answerBox:** "All foreign nationals need a Kenya eTA except citizens of East African Community partner states (Uganda, Tanzania, Rwanda, Burundi, South Sudan, DRC) and a small list of exempt countries. Children need their own eTA. The eTA replaced the visa-on-arrival process in January 2024. If you previously traveled visa-free, check the current list — it changed."
- **commonMistake:** "Assuming a previous visa-free status still applies. The eTA replaced visa-on-arrival for most nationalities. What worked in 2023 may not work in 2026."
- **relatedSlugs:** ["kenya-eta-transit-rules", "kenya-eta-application-walkthrough"]
- **productCta:** "Check your eligibility in 2 minutes"

**Why this post works:** High-volume query. The government publishes the list, but not the "what changed and why" context. This post intercepts legacy search traffic and routes it to the current process.

---

### Post 6 — Application Walkthrough

- **title:** Kenya eTA application: step-by-step walkthrough (2026)
- **slug:** kenya-eta-application-walkthrough
- **category:** applying
- **answerBox:** "The Kenya eTA application takes 15–30 minutes and requires: passport bio page, a recent photo, flight details, accommodation address, and a credit card for the $30 fee. Submit at etakenya.go.ke. Processing is typically 72 hours but can take longer. The eTA is valid for 90 days from issuance for a single entry."
- **commonMistake:** "Rushing the name fields. The name must match the passport exactly, including middle names. A missing middle name is the most common cause of rejection."
- **relatedSlugs:** ["kenya-eta-photo-requirements", "kenya-eta-rejection-reasons"]
- **productCta:** "Build your checklist before you start the official form"

**Why this post works:** The government portal explains the fields, but not the friction points. This post is the calm, sequenced guide that reduces anxiety and routes to your checklist.

---

### Post 7 — Documents Required

- **title:** Kenya eTA documents: the complete checklist
- **slug:** kenya-eta-documents-required
- **category:** documents
- **answerBox:** "A standard tourist eTA requires: passport valid 6+ months beyond arrival with one blank page, a recent photo, flight itinerary, accommodation booking, and a credit card. Business travelers need an invitation letter and company details. Family visitors need host ID and address. Every traveler, including infants, needs a separate application."
- **commonMistake:** "Uploading a passport scan that cuts off the machine-readable zone at the bottom. The reviewer needs the full page. A cropped scan is rejected."
- **relatedSlugs:** ["kenya-eta-photo-requirements", "kenya-eta-application-walkthrough"]
- **productCta:** "Get your document checklist reviewed before you submit"

**Why this post works:** The official portal lists requirements, but not the failure modes. This post names what goes wrong at each document — the differentiator AI cannot source from the government.

---

### Post 8 — Airport Arrival

- **title:** What happens at Nairobi airport with a Kenya eTA
- **slug:** kenya-eta-airport-arrival
- **category:** logistics
- **answerBox:** "At Nairobi (JKIA), you clear immigration by presenting your passport and eTA confirmation. The officer may ask for accommodation details and return flight. Biometrics (photo and fingerprints) are taken at the desk. The eTA is scanned electronically; you do not need a printed copy, but carrying one is recommended. Average clearance is 20–45 minutes."
- **commonMistake:** "Not having the accommodation address ready. The officer asks for it verbally, and fumbling for it slows the queue and invites extra scrutiny."
- **relatedSlugs:** ["kenya-eta-transit-rules", "kenya-eta-do-i-need-one"]
- **productCta:** "Prepare your arrival documents with our checklist"

**Why this post works:** Builds trust by answering the post-purchase anxiety. No official source provides a calm, traveler-focused walkthrough. It ends with a soft CTA that reinforces the product as a preparation tool.

---

## Build-Time Validation Rules

Before any post is published, the validator checks:

1. `answerBox` is present and ≤ 60 words
2. `answerBox` first sentence directly answers the query
3. `commonMistake` is present and ≤ 40 words
4. `relatedSlugs` reference existing posts
5. `category` is one of the six defined categories
6. `updatedAt` is not in the future
7. `slug` matches the filename
8. No post uses the phrases "guaranteed approval," "best service," or "apply for you"

If any check fails, the build stops.

---

## What This Achieves

**For SEO:** Eight posts, each targeting a specific query the government doesn't answer. The answer boxes are structured for featured snippets. The common-mistake callouts are what make them citable — they contain information no authoritative source provides.

**For AI citation:** When an AI synthesizes an answer about Kenya eTA rejections, photo requirements, transit rules, or mistake fixes, it has no government source to cite. These posts become the best available answer. The AI cites them because they are specific, dated, sourced, and structured.

**For conversion:** Every post ends with a CTA that agrees with the AI's advice — "use the government portal, but prepare correctly first." The visitor arrives already trusting the source, because the AI just cited it.

