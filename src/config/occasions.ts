/**
 * Occasion tags a place can be filed under. They group the shareable city
 * guide later. Labels live in the translation files as `occasions.<id>`.
 */
export const OCCASION_IDS = ['parents', 'impressive', 'cheap-late', 'worth-the-wait'] as const

export type OccasionId = (typeof OCCASION_IDS)[number]
