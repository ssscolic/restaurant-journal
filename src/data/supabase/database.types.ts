// GENERATED from the Supabase project's schema (Supabase "generate types"): do not edit by hand.
// Regenerate after changing a migration, e.g.:  supabase gen types typescript --linked

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18'
  }
  public: {
    Tables: {
      check_ins: {
        Row: {
          actor: string
          amount_spent: number | null
          couple_id: string
          created_at: string
          dish_notes: string
          id: string
          occasion_tags: string[]
          restaurant_id: string
          session_id: string
          updated_at: string
          verdict: string | null
          visited_on: string
        }
        Insert: {
          actor: string
          amount_spent?: number | null
          couple_id: string
          created_at?: string
          dish_notes?: string
          id?: string
          occasion_tags?: string[]
          restaurant_id: string
          session_id: string
          updated_at?: string
          verdict?: string | null
          visited_on: string
        }
        Update: {
          actor?: string
          amount_spent?: number | null
          couple_id?: string
          created_at?: string
          dish_notes?: string
          id?: string
          occasion_tags?: string[]
          restaurant_id?: string
          session_id?: string
          updated_at?: string
          verdict?: string | null
          visited_on?: string
        }
        Relationships: [
          {
            foreignKeyName: 'check_ins_couple_id_fkey'
            columns: ['couple_id']
            isOneToOne: false
            referencedRelation: 'couples'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'check_ins_restaurant_id_fkey'
            columns: ['restaurant_id']
            isOneToOne: false
            referencedRelation: 'restaurants'
            referencedColumns: ['id']
          },
        ]
      }
      couples: {
        Row: {
          created_at: string
          currency: string
          id: string
          monthly_budget: number | null
          owner_id: string
          owner_name: string
        }
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          monthly_budget?: number | null
          owner_id: string
          owner_name: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          monthly_budget?: number | null
          owner_id?: string
          owner_name?: string
        }
        Relationships: []
      }
      guides: {
        Row: {
          couple_id: string
          created_at: string
          is_public: boolean
          show_dish_notes: boolean
          slug: string
          title: string | null
          updated_at: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          is_public?: boolean
          show_dish_notes?: boolean
          slug: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          is_public?: boolean
          show_dish_notes?: boolean
          slug?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'guides_couple_id_fkey'
            columns: ['couple_id']
            isOneToOne: true
            referencedRelation: 'couples'
            referencedColumns: ['id']
          },
        ]
      }
      partners: {
        Row: {
          couple_id: string
          created_at: string
          display_name: string
          id: string
          rotation: number
          user_id: string | null
        }
        Insert: {
          couple_id: string
          created_at?: string
          display_name: string
          id?: string
          rotation?: number
          user_id?: string | null
        }
        Update: {
          couple_id?: string
          created_at?: string
          display_name?: string
          id?: string
          rotation?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'partners_couple_id_fkey'
            columns: ['couple_id']
            isOneToOne: true
            referencedRelation: 'couples'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          locale: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          locale?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          locale?: string
        }
        Relationships: []
      }
      restaurants: {
        Row: {
          address: string
          created_at: string
          created_by_couple: string | null
          cuisine: string
          id: string
          instagram_url: string | null
          lat: number | null
          lng: number | null
          maps_url: string | null
          name: string
          neighborhood: string
          price_level: number | null
          slug: string
          source: string
          tags: string[]
        }
        Insert: {
          address?: string
          created_at?: string
          created_by_couple?: string | null
          cuisine?: string
          id: string
          instagram_url?: string | null
          lat?: number | null
          lng?: number | null
          maps_url?: string | null
          name: string
          neighborhood?: string
          price_level?: number | null
          slug: string
          source: string
          tags?: string[]
        }
        Update: {
          address?: string
          created_at?: string
          created_by_couple?: string | null
          cuisine?: string
          id?: string
          instagram_url?: string | null
          lat?: number | null
          lng?: number | null
          maps_url?: string | null
          name?: string
          neighborhood?: string
          price_level?: number | null
          slug?: string
          source?: string
          tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: 'restaurants_created_by_couple_fkey'
            columns: ['created_by_couple']
            isOneToOne: false
            referencedRelation: 'couples'
            referencedColumns: ['id']
          },
        ]
      }
      wishlist_items: {
        Row: {
          added_by: string
          couple_id: string
          created_at: string
          id: string
          note: string
          restaurant_id: string
          source_url: string | null
        }
        Insert: {
          added_by: string
          couple_id: string
          created_at?: string
          id?: string
          note?: string
          restaurant_id: string
          source_url?: string | null
        }
        Update: {
          added_by?: string
          couple_id?: string
          created_at?: string
          id?: string
          note?: string
          restaurant_id?: string
          source_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'wishlist_items_couple_id_fkey'
            columns: ['couple_id']
            isOneToOne: false
            referencedRelation: 'couples'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'wishlist_items_restaurant_id_fkey'
            columns: ['restaurant_id']
            isOneToOne: false
            referencedRelation: 'restaurants'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_couple: {
        Args: { p_owner_name: string; p_partner_name: string }
        Returns: string
      }
      get_or_create_guide: {
        Args: never
        Returns: {
          couple_id: string
          created_at: string
          is_public: boolean
          show_dish_notes: boolean
          slug: string
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: '*'
          to: 'guides'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      new_guide_slug: { Args: never; Returns: string }
      regenerate_guide_slug: {
        Args: never
        Returns: {
          couple_id: string
          created_at: string
          is_public: boolean
          show_dish_notes: boolean
          slug: string
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: '*'
          to: 'guides'
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
