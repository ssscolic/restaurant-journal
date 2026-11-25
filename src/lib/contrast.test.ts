import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8')

function token(name: string): string {
  const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))
  if (!match) throw new Error(`--color-${name} is not defined in index.css`)
  return match[1] as string
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) =>
    v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

// WCAG 2.2: 4.5:1 for text (1.4.3), 3:1 for the parts of controls that identify them (1.4.11).
describe('colour contrast of the design tokens', () => {
  const grounds = ['#ffffff', token('cream'), token('sand')]

  it('keeps text readable on every background', () => {
    for (const fg of ['ink', 'muted', 'clay-dark', 'olive']) {
      for (const bg of grounds) {
        expect(contrast(token(fg), bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
    }
    // Clay is the brand colour but is 4.2:1 on sand, so on sand (hover states) use clay-dark.
    for (const bg of ['#ffffff', token('cream')]) {
      expect(contrast(token('clay'), bg), `clay on ${bg}`).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast('#ffffff', token('clay'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast('#ffffff', token('olive'))).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps form-control borders and the switch track visible on every background', () => {
    for (const bg of grounds) {
      expect(contrast(token('field'), bg), `field on ${bg}`).toBeGreaterThanOrEqual(3)
    }
    // The white thumb must stand out from the off-state track too.
    expect(contrast('#ffffff', token('field'))).toBeGreaterThanOrEqual(3)
  })
})
