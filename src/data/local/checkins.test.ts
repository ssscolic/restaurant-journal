import { beforeEach, describe, expect, it } from 'vitest'
import { ZodError } from 'zod'
import type { AppEvent } from '@/domain/types'
import { recordCheckIn, changeCheckIn } from '@/features/checkin/actions'
import { createLocalServices } from './index'
import { clearAll, readJson } from './storage'
import type { Services } from '../ports'

let s: Services
let clock = new Date('2026-11-11T08:00:00Z')
const COUPLE = 'couple-1'
const events = () => readJson<AppEvent[]>('events', [])

const base = {
  coupleId: COUPLE,
  sessionId: 'sess-1',
  restaurantId: 'seed_kafana-dva-hrasta',
  visitedOn: '2026-11-10',
  by: 'owner' as const,
}

beforeEach(() => {
  clearAll()
  clock = new Date('2026-11-11T08:00:00Z')
  s = createLocalServices({ now: () => clock })
})

describe('check-in repository', () => {
  it('stores an answer with optional details', async () => {
    const c = await s.checkIns.create({
      ...base,
      verdict: 'yes',
      dishNotes: '  get the lamb neck, skip dessert ',
      amountSpent: 4500,
      occasionTags: ['parents', 'parents', 'worth-the-wait'],
    })
    expect(c).toMatchObject({
      verdict: 'yes',
      dishNotes: 'get the lamb neck, skip dessert',
      amountSpent: 4500,
      occasionTags: ['parents', 'worth-the-wait'], // duplicates removed
      visitedOn: '2026-11-10',
    })
    expect(await s.checkIns.getBySession('sess-1')).toEqual(c)
  })

  it('works with nothing but the answer (one tap)', async () => {
    const c = await s.checkIns.create({ ...base, verdict: 'occasion' })
    expect(c).toMatchObject({ verdict: 'occasion', dishNotes: '', amountSpent: null, occasionTags: [] })
  })

  it('keeps one check-in per session', async () => {
    const first = await s.checkIns.create({ ...base, verdict: 'yes' })
    const again = await s.checkIns.create({ ...base, verdict: 'no', by: 'partner' })
    expect(again.id).toBe(first.id)
    expect(again.verdict).toBe('yes')
    expect(await s.checkIns.listForCouple(COUPLE)).toHaveLength(1)
  })

  it('lists the newest meal first and keeps couples apart', async () => {
    await s.checkIns.create({ ...base, sessionId: 'a', verdict: 'yes', visitedOn: '2026-11-02' })
    await s.checkIns.create({ ...base, sessionId: 'b', verdict: 'no', visitedOn: '2026-11-09' })
    await s.checkIns.create({ ...base, sessionId: 'c', coupleId: 'other', verdict: 'yes' })
    expect((await s.checkIns.listForCouple(COUPLE)).map((c) => c.sessionId)).toEqual(['b', 'a'])
  })

  it('drops occasion tags unless you would go back', async () => {
    const no = await s.checkIns.create({ ...base, verdict: 'no', occasionTags: ['parents'] })
    expect(no.occasionTags).toEqual([])
    const skipped = await s.checkIns.create({ ...base, sessionId: 'x', verdict: null, occasionTags: ['parents'] })
    expect(skipped.occasionTags).toEqual([])
  })

  it('rejects out-of-range values', async () => {
    await expect(s.checkIns.create({ ...base, verdict: 'yes', amountSpent: -1 })).rejects.toBeInstanceOf(ZodError)
    await expect(s.checkIns.create({ ...base, verdict: 'yes', amountSpent: 2_000_000 })).rejects.toBeInstanceOf(ZodError)
    await expect(s.checkIns.create({ ...base, verdict: 'yes', amountSpent: 10.5 })).rejects.toBeInstanceOf(ZodError)
    await expect(s.checkIns.create({ ...base, verdict: 'yes', dishNotes: 'x'.repeat(281) })).rejects.toBeInstanceOf(ZodError)
    await expect(s.checkIns.create({ ...base, verdict: 'yes', occasionTags: ['made-up'] })).rejects.toBeInstanceOf(ZodError)
    expect(await s.checkIns.listForCouple(COUPLE)).toEqual([])
  })

  it('updates the answer and details, clearing tags when the answer becomes "no"', async () => {
    const c = await s.checkIns.create({ ...base, verdict: 'yes', occasionTags: ['impressive'], amountSpent: 3000 })
    clock = new Date('2026-11-11T09:00:00Z')
    const edited = await s.checkIns.update(c.id, { dishNotes: 'order the soup', amountSpent: null })
    expect(edited).toMatchObject({ dishNotes: 'order the soup', amountSpent: null, occasionTags: ['impressive'] })
    expect(edited.updatedAt).toBe('2026-11-11T09:00:00.000Z')
    expect(edited.createdAt).toBe(c.createdAt)

    const changed = await s.checkIns.update(c.id, { verdict: 'no' })
    expect(changed).toMatchObject({ verdict: 'no', occasionTags: [] })
  })

  it('refuses to update a check-in that does not exist', async () => {
    await expect(s.checkIns.update('nope', { dishNotes: 'x' })).rejects.toThrow()
  })
})

describe('events', () => {
  it('records check_in_completed once, with no personal details', async () => {
    const c = await s.checkIns.create({ ...base, verdict: 'yes', amountSpent: 4500, dishNotes: 'lamb neck' })
    await s.checkIns.update(c.id, { dishNotes: 'lamb neck, skip dessert' })
    const done = events().filter((e) => e.name === 'check_in_completed')
    expect(done).toHaveLength(1)
    expect(done[0]).toMatchObject({ coupleId: COUPLE, actor: 'owner' })
    expect(done[0]?.props).toEqual({ sessionId: 'sess-1', verdict: 'yes', hasAmount: true, hasNotes: true })
    expect(JSON.stringify(done[0])).not.toContain('4500')
  })

  it('does not count "we didn\'t go", but counts it if they answer later', async () => {
    const skip = await s.checkIns.create({ ...base, verdict: null })
    expect(events().filter((e) => e.name === 'check_in_completed')).toHaveLength(0)
    await s.checkIns.update(skip.id, { verdict: 'yes' })
    expect(events().filter((e) => e.name === 'check_in_completed')).toHaveLength(1)
  })
})

describe('recording a check-in', () => {
  async function onWantToTry() {
    return s.wishlist.add({ coupleId: COUPLE, restaurantId: base.restaurantId, addedBy: 'owner' })
  }

  it('takes the place off the want-to-try list when they went', async () => {
    await onWantToTry()
    const { checkIn, removedFromList } = await recordCheckIn(s, { ...base, verdict: 'yes' })
    expect(removedFromList).toBe(true)
    expect(checkIn.verdict).toBe('yes')
    expect(await s.wishlist.list(COUPLE)).toEqual([])
  })

  it('also takes it off for "no": they have tried it', async () => {
    await onWantToTry()
    expect((await recordCheckIn(s, { ...base, verdict: 'no' })).removedFromList).toBe(true)
  })

  it('leaves the list alone when they did not go', async () => {
    await onWantToTry()
    const { removedFromList } = await recordCheckIn(s, { ...base, verdict: null })
    expect(removedFromList).toBe(false)
    expect(await s.wishlist.list(COUPLE)).toHaveLength(1)
  })

  it('reports false when the place was not on the list, and leaves other places alone', async () => {
    await s.wishlist.add({ coupleId: COUPLE, restaurantId: 'seed_other', addedBy: 'owner' })
    expect((await recordCheckIn(s, { ...base, verdict: 'yes' })).removedFromList).toBe(false)
    expect(await s.wishlist.list(COUPLE)).toHaveLength(1)
  })

  it('removes the place if a skipped meal is answered later', async () => {
    await onWantToTry()
    const { checkIn } = await recordCheckIn(s, { ...base, verdict: null })
    const result = await changeCheckIn(s, checkIn, { verdict: 'occasion' })
    expect(result.removedFromList).toBe(true)
    expect(result.checkIn.verdict).toBe('occasion')
  })
})

describe('dev helper', () => {
  it('moves the latest decision into the past so the check-in is due', async () => {
    const { id } = await s.sessions.create({ coupleId: COUPLE, filters: { priceLevels: [], neighborhoods: [], cuisines: [], mood: null, maxKm: null, origin: null }, candidateIds: ['a'] })
    await s.sessions.submitPicks(id, 'owner', ['a'])
    await s.sessions.submitPicks(id, 'partner', ['a'])
    await s.sessions.confirm(id, 'owner', 'a')
    expect(await s.devTools?.backdateLatestDecision('other-couple')).toBe(false)
    expect(await s.devTools?.backdateLatestDecision(COUPLE)).toBe(true)
    const [session] = await s.sessions.listForCouple(COUPLE)
    expect(new Date(session!.decidedAt!).getTime()).toBe(clock.getTime() - 30 * 3_600_000)
  })
})
