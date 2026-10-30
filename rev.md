Section 1 — Hero: Motion Does the Work
Layout
Asymmetric two-column. Left: headline, subhead, dual CTA. Right: a live, subtle motion scene — not a video, not a stock photo, but a composed illustration that animates on load and gently loops.

The motion scene (right side)
Two soft 3D cards floating in a gentle parallax field:

Left card — a traveler's checklist, mid-completion. A checkmark ticks in; a progress bar advances 68% → 72%. A small avatar bubble (illustrated, not photographic) fills in a date field.

Right card — a business dashboard, a case list with a status pill changing from awaiting_customer → under_review. A small team avatar cluster updates.

Between them — a thin connecting line that pulses once every 6 seconds, as if data is moving between the traveler and the business.

The motion is slow, sparse, and purposeful. Nothing spins. Nothing bounces. The animation says "this is a working system" without distracting from the copy.

Motion technique: Framer Motion with initial / animate / whileInView. Use prefers-reduced-motion to freeze all loops and show the final frame. Performance: CSS transforms only, no layout shift, no heavy JS.

Copy (dual-audience, one headline)
The headline has to work for both. Something like:

"Kenya eTAs, done right — for travelers and the businesses that move them."

Sub-headline, two short sentences, one per audience:

"Prepare your application with a personalized checklist and human review. Or bring your agency, school, or team onto a dashboard that handles every traveler in one place."

CTAs
Primary: "Start my application" → traveler signup

Secondary: "For businesses" → anchors to the business section (not a separate page — keep them on the page, the anchor is the branch point)

Trust strip (small, below CTAs)
"Not a government website. We assist with preparation; you submit on the official Kenya portal."

"Your passport is deleted 30 days after case closure."

"Pay only when your checklist is complete."

Motion detail
The hero scene fades in with a 400ms stagger:

Background gradient: 0ms

Left card: 100ms

Right card: 200ms

The pulse line: 400ms, then loops every 6s

Copy: fades up at 300ms

None of this is noticeable as "an animation." It just feels like the page assembled itself as you arrived. That's the standard.

Section 2 — The Branch: Two Lanes
This is the signature section. After the hero, the page physically splits. On desktop, a single vertical line runs down the center of the page, then divides into two — a Y-shape — and two lanes descend in parallel.

Left lane — For travelers
Heading: "For travelers who want it right the first time."

Three stacked scenes, each with an illustrated photograph (not a stock image; see the images section below) and a short caption:

"A checklist built for your trip." — image: a traveler on a train, phone in hand, checklist visible on the screen, warm afternoon light. Caption: "Fields adapt to your purpose of travel, nationality, and accommodation — no irrelevant questions, no surprises at the portal."

"Documents checked before you submit." — image: close-up of a hand holding a passport over a desk, screen showing a green checkmark and a thumbnail. Caption: "Blurry scans, wrong file types, missing pages — caught before you upload to the official portal."

"A human review when you need it." — image: a reviewer at a desk with a headset, warm lighting, screen showing a case with a correction request. Caption: "At the Assisted tier, a trained reviewer flags issues and asks for fixes before you submit."

CTA at the bottom of the left lane: "Start my application"

Right lane — For businesses
Heading: "For agencies, schools, recruiters, and teams."

Three stacked scenes, each with a dashboard screenshot or mockup (real UI, not a stylized illustration), each with a short caption:

"Every traveler in one dashboard." — image: the actual case list from your app, with realistic data, five cases in different statuses, three team members assigned. Caption: "Create cases for employees, students, or clients. Assign to staff. Track status without spreadsheets."

"Team roles, not shared passwords." — image: the team management UI (once built), showing an owner and two members with different permissions. Caption: "Invite your staff. Give each the right access. See who did what, when."

"Volume pricing that respects your workflow." — image: a monthly invoice preview, or the plan comparison card (Starter / Essential / Growth) with the Essential tier highlighted. Caption: "Start free. Upgrade when you need more cases. Negotiated rates for high-volume partners."

CTA at the bottom of the right lane: "Request a business demo" (a form, not a signup — businesses want a conversation, not a checkout)

Motion
As the lane divider appears (the Y-fork), it draws itself downward (SVG path stroke animation, 1.2s ease-out). Then each scene card fades up on scroll (whileInView with once: true). The two lanes animate in sync but mirrored — left slides from left, right slides from right, both at the same speed. This creates a subtle visual rhyme.

Mobile
The lanes stack vertically. The Y-fork becomes a single vertical line with two labeled branches (a small "For travelers" tag, then the traveler content, then a "For businesses" tag, then the business content). No horizontal scroll, no hidden content.

Section 3 — The Image System (this is where the design lives or dies)
The images are the hardest part, and the most important. Here's the strategy:

Three image styles, each with a job
Style	Use	How to source
Illustrated photography (left lane)	Traveler scenes — warm, human, specific	Commission from a photographer or AI-generate with a consistent prompt; the person must look like a real traveler, not a model. Prefer photos of people using a phone or laptop, not photos of people holding a passport at the camera.
Real UI screenshots (right lane)	Business scenes — show the actual product	Screenshot your own app. Use realistic-looking fake data. Add a soft shadow and a subtle browser chrome. Do not mock up a fake dashboard — show the real one, even if it's sparse. Honesty is a feature.
Abstract textures (accents)	Backgrounds, dividers, brand moments	Generated gradient mesh, topographic lines, or subtle grain — all CSS or SVG, no images needed
The photography direction (left lane)
Do not use: stock photos of smiling people holding passports at the camera, airport stock photography, Maasai warriors, generic "Africa" imagery, business people shaking hands.

Do use: candid shots of people mid-task — a woman on a train looking at her phone, a man at a café with a laptop open, a parent helping a teenager fill out a form at a kitchen table, a reviewer at a desk with a headset and a screen showing a document. The images should suggest "this is what it feels like to use the product", not "this is what Kenya looks like."

Where to source images
Given you have no budget for a photographer and the brand is new, three options:

AI-generated, carefully prompted — Midjourney v6 or Flux. Prompt: "candid photo of a woman in her 30s on a train, looking at her phone, warm afternoon light, shot on 35mm film, not looking at camera, soft bokeh". Generate 8, pick 3, ensure all three look like the same photographic style. This is the fastest path and can look genuinely good if the prompts are disciplined.

Unsplash/Pexels, but curated — search for "woman on train phone", "man laptop café candid", "reviewer desk headset". Ignore anything that looks like a stock photo. Prefer images with warm light and shallow depth of field. Unsplash License is commercial-use-free.

Commissioned photography — once you have revenue, hire a photographer to shoot real users. Until then, use option 1 or 2.

For the business lane, use your own app — screenshots at 2× pixel density, with real-looking fake case data. If the app looks sparse, that's honest; it also tells you what to build next.

Section 4 — The Motion System (this is the "subtle" part)
Motion is the difference between "a website" and "a product". But subtle motion is a discipline, not a decoration. Here are the rules:

What moves
Element	Motion	Duration	Easing
Hero cards	Fade + 8px translateY	500ms	cubic-bezier(0.22, 1, 0.36, 1) (ease-out expo)
Hero pulse line	Stroke opacity 0→1→0, looping	6s loop	ease-in-out
Lane fork	SVG path draw	1200ms	ease-out
Section cards	Fade + 12px translateY on enter	400ms	cubic-bezier(0.22, 1, 0.36, 1)
Button hover	Background + 1px translateY	150ms	ease-out
Card hover (business)	2px lift, shadow deepens	200ms	ease-out
Nav CTA	Scale 1 → 1.02 on hover	120ms	ease-out
Status pill (in dashboard screenshots)	Color transitions	800ms, on loop	ease-in-out
What does NOT move
Anything below the fold that isn't a card entering the viewport

Text (no letter-by-letter animations; they feel gimmicky at this tier)

The nav (sticky, no motion on scroll)

Any element that would distract while reading

Anything that plays more than once (hero pulse loops; everything else fires once)

Accessibility
Every motion respects prefers-reduced-motion: reduce. In that mode:

Hero cards render at final state

Pulse line is static

Lane fork is fully drawn

Cards don't animate in

Hover still works (state change is essential), but no translateY

Technical stack
Framer Motion for orchestration (stagger, whileInView, useReducedMotion)

CSS transitions for hover states (simpler, faster than JS)

SVG path animation for the lane fork (stroke-dasharray + stroke-dashoffset)

No animation libraries beyond Framer Motion — no GSAP, no Lottie, no GreenSock. One tool, used well.

Performance rules
All animation uses transform and opacity only (GPU-composited)

No width, height, top, left, or box-shadow animated (causes repaints)

Scroll-triggered animations use IntersectionObserver (via Framer Motion's whileInView)

Hero scene is < 80 KB total (SVG + inline styles, no image files for the cards themselves)

Lighthouse performance target: ≥ 95 on mobile

Section 5 — Pricing (shared, after the branch)
After the two lanes rejoin at the bottom, a single pricing section appears. Both audiences see the same three tiers, but the CTA below the tier changes based on where the visitor came from.

Tier cards — three across on desktop:

Guided	Assisted	Complex
KES 2,500	KES 5,000	KES 8,000
Checklist + automated checks	+ Human review + corrections	+ Multi-traveler coordination
[Start application]	[Start application]	[Talk to us]
Below, in small text:

"Government eTA fees (USD 30) are separate and paid directly on the official Kenya portal. Not a government website."

For businesses, a separate strip below:

Partner with eTAhelp. Refer travelers, track commissions, access a shared dashboard. [Request a demo →]

Motion
Pricing cards fade in with a stagger of 60ms each. When the visitor hovers a card, the card lifts 4px and the CTA background darkens 4%. No scale, no color flood.

Section 6 — Trust and Close
Two-column layout, small:

Left column — "Why eTAhelp" — 4 trust signals, each with a small icon and one sentence:

"Your passport is deleted 30 days after case closure."

"We follow Kenya's Data Protection Act."

"Every status change is recorded. You can see exactly what happened."

"We are not a government agency. You submit on the official portal."

Right column — final CTA — a compact form or button:

"Ready to start? It takes 15 minutes."
[Start my application] or [For businesses]

Below, a single line: "Support: [support email]".

Motion
No motion here. This section is a resting point. The page has told its story; the visitor is either converting or leaving. Motion would be noise.

Section 7 — What This Page Does That a Standard Page Doesn't
Comparing to the earlier brainstorm, this design adds:

A visual branch — not a tab, not a menu, but two parallel narratives that share a page. This is unusual and reads as "designed."

Real product surfaces in the business lane — not illustrations, actual UI. This is more convincing than any stock photo.

Motion that explains — the pulse line between the two cards in the hero literally shows data flowing from traveler to business. That's a metaphor made visible.

Two audience-specific CTAs — traveler goes to signup, business goes to a demo form. Neither has to hunt for their path.

A commitment to restraint — the restraint is the design. No dancing, no letter-by-letter, no parallax scenes that break on scroll. Everything happens for a reason.

Section 8 — What to Build First (order of work)
Step	What	Est. effort
1	Hero copy + dual CTA + trust strip	1 hour
2	Hero motion scene (two cards + pulse line) with Framer Motion	4 hours
3	Lane fork SVG + branch layout	3 hours
4	Left lane (traveler) — 3 scenes, copy, illustrated photos (AI or curated Unsplash)	6 hours
5	Right lane (business) — 3 scenes, real app screenshots with fake data	4 hours
6	Pricing section (shared, 3 tiers) + business partner strip	2 hours
7	Trust section + final CTA	1 hour
8	Reduced-motion fallback + accessibility pass	2 hours
9	Mobile stacking for the two lanes	2 hours
10	Performance pass (Lighthouse ≥ 95 mobile)	2 hours
Total: ~27 hours of focused design + build for the home page alone. That's 3–4 full working days.

The One-Sentence Brief
The home page should feel like a product that already works — two audiences clearly served, motion that explains rather than decorates, and images that show real people mid-task rather than posed travelers holding passports at the camera.

If a traveler lands here and thinks "this is help with the form," and a travel agency owner lands here and thinks "this could save my team time," — and neither feels like they're on the wrong site — the page has succeeded.

