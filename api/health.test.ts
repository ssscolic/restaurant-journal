import { describe, expect, it } from 'vitest'
import health from './health'

describe('api/health (Vercel Function spike)', () => {
  it('runs the shared decision engine and time zone rules', async () => {
    const response = health.fetch()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toMatchObject({ ok: true, checks: { engine: true, timeZone: true } })
  })
})
