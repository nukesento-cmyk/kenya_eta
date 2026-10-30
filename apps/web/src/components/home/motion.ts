/** Shared motion settings for the home page (see rev.md, "The Motion System"). */
export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

/** Scroll-in: fire once, when a third of the element is visible. */
export const IN_VIEW = { once: true, amount: 0.3 } as const;
