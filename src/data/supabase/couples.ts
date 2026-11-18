import type { Couple, NewCouple } from '@/domain/types'
import { unwrap } from '../errors'
import type { CoupleRepository } from '../ports'
import type { Client } from './client'
import { toCouple, type CoupleWithPartner } from './mappers'

const WITH_PARTNER = '*, partners(*)'

/** The owner's couple. What a person may read or change is enforced by the database, not here. */
export class SupabaseCoupleRepository implements CoupleRepository {
  private client: Client

  constructor(client: Client) {
    this.client = client
  }

  async getForOwner(ownerId: string): Promise<Couple | null> {
    const { data, error } = await this.client
      .from('couples')
      .select(WITH_PARTNER)
      .eq('owner_id', ownerId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    return data ? toCouple(data as CoupleWithPartner) : null
  }

  /** Also used to resolve the partner link while sessions and links are still stored on the device. */
  async getById(coupleId: string): Promise<Couple | null> {
    const { data, error } = await this.client
      .from('couples')
      .select(WITH_PARTNER)
      .eq('id', coupleId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    return data ? toCouple(data as CoupleWithPartner) : null
  }

  /** Creates the couple and its partner row together (one database function: both or neither). */
  async create(input: NewCouple): Promise<Couple> {
    unwrap(
      await this.client.rpc('create_couple', {
        p_owner_name: input.ownerName,
        p_partner_name: input.partnerName,
      }),
    )
    const created = await this.getForOwner(input.ownerId)
    if (!created) throw new Error('The couple was created but could not be read back')
    return created
  }

  async update(
    coupleId: string,
    patch: Partial<Pick<Couple, 'monthlyBudget' | 'ownerName'>> & { partnerName?: string },
  ): Promise<Couple> {
    const columns: { owner_name?: string; monthly_budget?: number | null } = {}
    const ownerName = patch.ownerName?.trim()
    if (ownerName) columns.owner_name = ownerName
    if (patch.monthlyBudget !== undefined) columns.monthly_budget = patch.monthlyBudget

    if (Object.keys(columns).length > 0) {
      const { error } = await this.client.from('couples').update(columns).eq('id', coupleId)
      if (error) throw new Error(error.message)
    }
    const partnerName = patch.partnerName?.trim()
    if (partnerName) {
      const { error } = await this.client
        .from('partners')
        .update({ display_name: partnerName })
        .eq('couple_id', coupleId)
      if (error) throw new Error(error.message)
    }

    const updated = await this.getById(coupleId)
    if (!updated) throw new Error('Couple not found')
    return updated
  }
}
