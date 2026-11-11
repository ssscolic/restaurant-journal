import { z } from 'zod'
import { maxMealSpendRsd } from '@/config/budget'
import { OCCASION_IDS } from '@/config/occasions'
import type { Verdict } from '@/domain/types'

const fieldsSchema = z.object({
  verdict: z.enum(['yes', 'occasion', 'no']).nullable(),
  dishNotes: z.string().trim().max(280),
  amountSpent: z.number().int().min(0).max(maxMealSpendRsd).nullable(),
  occasionTags: z.array(z.enum(OCCASION_IDS)),
})

export interface CheckInFields {
  verdict: Verdict | null
  dishNotes: string
  amountSpent: number | null
  occasionTags: string[]
}

/** Only places you would go back to are filed under an occasion. */
const keepsOccasions = (verdict: Verdict | null) => verdict === 'yes' || verdict === 'occasion'

/**
 * Validates and tidies the editable parts of a check-in: trims the note,
 * removes duplicate tags, and drops tags when the answer is "no" or "we didn't go".
 * Throws a ZodError for anything out of range.
 */
export function sanitizeCheckIn(input: {
  verdict: Verdict | null
  dishNotes?: string
  amountSpent?: number | null
  occasionTags?: string[]
}): CheckInFields {
  const parsed = fieldsSchema.parse({
    verdict: input.verdict,
    dishNotes: input.dishNotes ?? '',
    amountSpent: input.amountSpent ?? null,
    occasionTags: [...new Set(input.occasionTags ?? [])],
  })
  return {
    ...parsed,
    occasionTags: keepsOccasions(parsed.verdict) ? parsed.occasionTags : [],
  }
}
