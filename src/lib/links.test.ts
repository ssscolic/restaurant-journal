import { describe, expect, it } from 'vitest'
import { parseSourceLink } from './links'

describe('parseSourceLink', () => {
  it('recognizes an Instagram profile and extracts the handle', () => {
    const link = parseSourceLink('https://www.instagram.com/someaccount/?hl=en')
    expect(link?.kind).toBe('instagram')
    expect(link?.handle).toBe('someaccount')
  })

  it('recognizes Instagram posts and reels without inventing a handle', () => {
    expect(parseSourceLink('https://instagram.com/p/AbC123/')?.handle).toBeUndefined()
    expect(parseSourceLink('https://www.instagram.com/reel/xyz/')?.kind).toBe('instagram')
  })

  it('accepts links pasted without a scheme', () => {
    const link = parseSourceLink('instagram.com/burek.lover')
    expect(link?.url).toBe('https://instagram.com/burek.lover')
    expect(link?.handle).toBe('burek.lover')
  })

  it('reads the place name from a Google Maps place URL', () => {
    const link = parseSourceLink(
      'https://www.google.com/maps/place/Kafana+Dva+Hrasta/@44.8241,20.4602,17z/data=!3m1',
    )
    expect(link?.kind).toBe('google-maps')
    expect(link?.suggestedName).toBe('Kafana Dva Hrasta')
  })

  it('decodes percent-encoded names', () => {
    const link = parseSourceLink('https://www.google.rs/maps/place/%C4%8Cubura+Brunch/@44.79,20.47')
    expect(link?.suggestedName).toBe('Čubura Brunch')
  })

  it('recognizes short Google Maps links without a name', () => {
    const link = parseSourceLink('https://maps.app.goo.gl/AbCdEf123')
    expect(link?.kind).toBe('google-maps')
    expect(link?.suggestedName).toBeUndefined()
  })

  it('ignores coordinate-only Google Maps queries', () => {
    expect(parseSourceLink('https://www.google.com/maps?q=44.8,20.4')?.suggestedName).toBeUndefined()
  })

  it('keeps other web links as "other"', () => {
    expect(parseSourceLink('https://example.com/menu')?.kind).toBe('other')
  })

  it('rejects non-links and unsafe schemes', () => {
    expect(parseSourceLink('')).toBeNull()
    expect(parseSourceLink('not a link')).toBeNull()
    expect(parseSourceLink('javascript:alert(1)')).toBeNull()
    expect(parseSourceLink('data:text/html,hi')).toBeNull()
    expect(parseSourceLink('ftp://example.com/file')).toBeNull()
  })
})
