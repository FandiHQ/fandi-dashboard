/**
 * The landing's FAQ, in reading order. One list for the visible accordion
 * (CloseScene) and for the FAQPage structured data (app/(public)/page.tsx),
 * so what a search engine is told is exactly what a visitor can read.
 *
 * The numbers are the `qN` / `aN` keys in messages (landingV2.faq). The
 * order is by how often the question stops a first-time fan: what a Fandi
 * is, then what happens to the money, then whether it is fair.
 */
export const FAQ_ORDER = [1, 6, 3, 8, 2, 7, 4, 5] as const;
