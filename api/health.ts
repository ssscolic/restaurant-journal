import {
  createSession,
  submitPicks,
  viewFor,
} from '../src/lib/decision/engine'
import { EMPTY_FILTERS } from '../src/lib/decision/types'
import { weekStart } from '../src/lib/decision/week'

/**
 * Spike (Phase B0): proves that code shared with the front end runs inside a
 * Vercel Function, including its `@/` imports and Belgrade time zone support,
 * before the real server code is built on top of it. Returns no secrets and
 * reads no environment variables. It can be deleted once the real API exists.
 */
export default {
  fetch(): Response {
    const now = new Date('2026-11-11T18:00:00Z')
    let session = createSession({
      id: 'spike',
      coupleId: 'spike',
      filters: EMPTY_FILTERS,
      candidateIds: ['a', 'b', 'c'],
      now,
    })
    session = submitPicks(session, 'owner', ['a', 'b'], now)
    session = submitPicks(session, 'partner', ['b', 'c'], now)
    const view = viewFor(session, 'owner', [], now)

    const checks = {
      // The decision engine ran: both picked, and only "b" is on both lists.
      engine: view.status === 'revealed' && view.overlap.length === 1 && view.overlap[0] === 'b',
      // Belgrade time zone data is present: Sunday 23:00 UTC is already Monday in Belgrade.
      timeZone: weekStart(new Date('2026-11-08T23:00:00Z')) === '2026-11-09',
    }

    return Response.json(
      { ok: Object.values(checks).every(Boolean), checks, node: process.version },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  },
}
