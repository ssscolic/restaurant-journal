import type { Couple, PartnerContext } from '@/domain/types'
import type { PartnerAccess } from '../ports'
import { readJson, writeJson } from './storage'

const KEY = 'invites'

type InviteMap = Record<string, string> // token -> coupleId

/** 24 random bytes as hex: unguessable, URL-safe. */
function randomToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export class LocalPartnerAccess implements PartnerAccess {
  private couples: { getById(coupleId: string): Promise<Couple | null> }

  constructor(couples: { getById(coupleId: string): Promise<Couple | null> }) {
    this.couples = couples
  }

  async getInviteToken(coupleId: string): Promise<string> {
    const invites = readJson<InviteMap>(KEY, {})
    const existing = Object.keys(invites).find((token) => invites[token] === coupleId)
    if (existing) return existing
    const token = randomToken()
    writeJson(KEY, { ...invites, [token]: coupleId })
    return token
  }

  async resolve(token: string): Promise<PartnerContext | null> {
    const coupleId = readJson<InviteMap>(KEY, {})[token]
    if (!coupleId) return null
    const couple = await this.couples.getById(coupleId)
    if (!couple) return null
    return {
      coupleId: couple.id,
      ownerName: couple.ownerName,
      partnerName: couple.partner.displayName,
    }
  }
}
