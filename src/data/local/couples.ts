import type { Couple, NewCouple } from '@/domain/types'
import type { CoupleRepository } from '../ports'
import { newId } from '@/lib/utils'
import { readJson, writeJson } from './storage'

const KEY = 'couples'

type CoupleMap = Record<string, Couple> // keyed by ownerId (one couple per owner)

export class LocalCoupleRepository implements CoupleRepository {
  private all(): CoupleMap {
    return readJson<CoupleMap>(KEY, {})
  }

  async getForOwner(ownerId: string): Promise<Couple | null> {
    return this.all()[ownerId] ?? null
  }

  /** Local-only helper used to resolve partner invites. */
  async getById(coupleId: string): Promise<Couple | null> {
    return Object.values(this.all()).find((c) => c.id === coupleId) ?? null
  }

  async create(input: NewCouple): Promise<Couple> {
    const couple: Couple = {
      id: newId('couple'),
      ownerId: input.ownerId,
      ownerName: input.ownerName.trim(),
      partner: { id: newId('partner'), displayName: input.partnerName.trim() },
      monthlyBudget: null,
      currency: 'RSD',
      createdAt: new Date().toISOString(),
    }
    writeJson(KEY, { ...this.all(), [input.ownerId]: couple })
    return couple
  }

  async update(
    coupleId: string,
    patch: Partial<Pick<Couple, 'monthlyBudget' | 'ownerName'>> & { partnerName?: string },
  ): Promise<Couple> {
    const all = this.all()
    const current = Object.values(all).find((c) => c.id === coupleId)
    if (!current) throw new Error('Couple not found')
    const next: Couple = {
      ...current,
      ownerName: patch.ownerName?.trim() || current.ownerName,
      monthlyBudget:
        patch.monthlyBudget === undefined ? current.monthlyBudget : patch.monthlyBudget,
      partner: patch.partnerName
        ? { ...current.partner, displayName: patch.partnerName.trim() }
        : current.partner,
    }
    writeJson(KEY, { ...all, [current.ownerId]: next })
    return next
  }
}
