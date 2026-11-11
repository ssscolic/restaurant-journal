import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { OCCASION_IDS } from '@/config/occasions'
import en from './locales/en.json'
import sr from './locales/sr-Latn.json'

type Tree = { [key: string]: string | Tree }

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') out[path] = value
    else Object.assign(out, flatten(value, path))
  }
  return out
}

const enFlat = flatten(en as Tree)
const srFlat = flatten(sr as Tree)

/** "list.count_one" -> "list.count"; other keys are returned unchanged. */
const baseKey = (key: string) => key.replace(PLURAL_SUFFIX, '')

const bases = (flat: Record<string, string>) => new Set(Object.keys(flat).map(baseKey))

/** The {{variables}} used by a base key, across all of its plural forms. */
function variables(flat: Record<string, string>, base: string): string[] {
  const names = new Set<string>()
  for (const [key, value] of Object.entries(flat)) {
    if (baseKey(key) === base) for (const m of value.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) names.add(m[1] as string)
  }
  return [...names].sort()
}

describe('translations are complete and consistent', () => {
  it('has the same keys in English and Serbian', () => {
    const enBases = bases(enFlat)
    const srBases = bases(srFlat)
    expect([...enBases].filter((k) => !srBases.has(k)), 'missing in Serbian').toEqual([])
    expect([...srBases].filter((k) => !enBases.has(k)), 'missing in English').toEqual([])
  })

  it('has no empty strings', () => {
    for (const flat of [enFlat, srFlat]) {
      expect(Object.entries(flat).filter(([, v]) => v.trim() === '').map(([k]) => k)).toEqual([])
    }
  })

  it('only uses variables the code provides, and keeps every {{count}}', () => {
    // Serbian may leave a variable out on purpose (for example it writes "Beograd"
    // itself, or avoids a gendered form that needed a name), but it must never use a
    // variable English doesn't have, and a plural string must keep its count.
    const problems: string[] = []
    for (const base of bases(enFlat)) {
      const enVars = variables(enFlat, base)
      const srVars = variables(srFlat, base)
      const unknown = srVars.filter((v) => !enVars.includes(v))
      if (unknown.length) problems.push(`${base}: Serbian uses {{${unknown.join('}}, {{')}}} which the code does not pass`)
      if (enVars.includes('count') && !srVars.includes('count')) problems.push(`${base}: Serbian dropped {{count}}`)
    }
    expect(problems).toEqual([])
  })

  it('provides every plural form each language needs', () => {
    for (const [lang, flat, locale] of [['en', enFlat, 'en'], ['sr-Latn', srFlat, 'sr-Latn']] as const) {
      const needed = new Intl.PluralRules(locale).resolvedOptions().pluralCategories
      const pluralBases = new Set(Object.keys(flat).filter((k) => PLURAL_SUFFIX.test(k)).map(baseKey))
      for (const base of pluralBases) {
        const have = Object.keys(flat).filter((k) => baseKey(k) === base).map((k) => k.match(PLURAL_SUFFIX)![1])
        const missing = needed.filter((c) => !have.includes(c))
        expect(missing, `${lang} ${base} lacks plural forms`).toEqual([])
      }
    }
  })

  it('never prints the English city name inside Serbian text', () => {
    expect(Object.entries(srFlat).filter(([, v]) => v.includes('{{city}}')).map(([k]) => k)).toEqual([])
  })
})

// ---- every translation key the code asks for must exist
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [path] : []
  })
}

const source = sourceFiles(join(process.cwd(), 'src')).map((f) => readFileSync(f, 'utf8')).join('\n')

describe('the code only asks for translations that exist', () => {
  const has = (key: string) => key in enFlat || Object.keys(enFlat).some((k) => baseKey(k) === key)

  it('has every literal t(\'key\') in English', () => {
    const used = [...source.matchAll(/\bt\(\s*'([a-zA-Z][\w.-]*)'/g)].map((m) => m[1] as string)
    expect(used.length).toBeGreaterThan(100) // the scan itself works
    expect([...new Set(used)].filter((k) => !has(k)).sort()).toEqual([])
  })

  it('has every dynamic key family the code builds', () => {
    const families: Record<string, string[]> = {
      'occasions.': [...OCCASION_IDS],
      'checkin.verdicts.': ['yes', 'occasion', 'no'],
      'decide.filters.moods.': ['light', 'hearty', 'new'],
      'ended.reason.': ['expired', 'no_options', 'cancelled'],
      'decided.via.': ['overlap', 'draw', 'fallback'],
      'list.source.': ['instagram', 'google-maps', 'other'],
      'add.detected.': ['instagram', 'instagramHandle', 'google-maps', 'other'],
    }
    const missing = Object.entries(families).flatMap(([prefix, ids]) =>
      ids.filter((id) => !has(prefix + id)).map((id) => prefix + id),
    )
    expect(missing).toEqual([])
  })

  it('has a message for every decision error code', () => {
    const types = readFileSync(join(process.cwd(), 'src/lib/decision/types.ts'), 'utf8')
    const block = types.slice(types.indexOf('export type DecisionErrorCode'))
    const codes = [...block.matchAll(/\|\s*'(\w+)'/g)].map((m) => m[1] as string)
    expect(codes.length).toBeGreaterThan(8)
    expect(codes.filter((c) => !has(`errors.${c}`))).toEqual([])
  })
})
