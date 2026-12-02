// Aligne sur les migrations Supabase S04 et S05.
// Regenerer des que la CLI locale est disponible :
// supabase gen types typescript --local > src/types/database.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      organization_memberships: {
        Row: {
          tenant_id: string
          user_id: string
          role: 'organization_admin' | 'election_manager'
        }
        Insert: {
          tenant_id: string
          user_id: string
          role: 'organization_admin' | 'election_manager'
        }
        Update: {
          tenant_id?: string
          user_id?: string
          role?: 'organization_admin' | 'election_manager'
        }
        Relationships: []
      }
      elections: {
        Row: {
          id: string
          tenant_id: string
          title: string
          starts_on: string | null
          ends_on: string | null
          status: 'draft'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          title: string
          starts_on?: string | null
          ends_on?: string | null
          status?: 'draft'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          tenant_id?: string
          title?: string
          starts_on?: string | null
          ends_on?: string | null
          status?: 'draft'
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      organizations: {
        Row: {
          tenant_id: string
          slug: string
          name: string
          status: Database["public"]["Enums"]["organization_status"]
          created_at: string
          updated_at: string
        }
        Insert: {
          tenant_id?: string
          slug: string
          name: string
          status?: Database["public"]["Enums"]["organization_status"]
          created_at?: string
          updated_at?: string
        }
        Update: {
          tenant_id?: string
          slug?: string
          name?: string
          status?: Database["public"]["Enums"]["organization_status"]
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      domains: {
        Row: {
          tenant_id: string
          id: string
          hostname: string
          verified: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          tenant_id: string
          id?: string
          hostname: string
          verified?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          tenant_id?: string
          id?: string
          hostname?: string
          verified?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "domains_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["tenant_id"]
          },
        ]
      }
      organization_preferences: {
        Row: {
          tenant_id: string
          default_locale: string
          settings: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          tenant_id: string
          default_locale?: string
          settings?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          tenant_id?: string
          default_locale?: string
          settings?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_preferences_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["tenant_id"]
          },
        ]
      }
      organization_branding: {
        Row: {
          tenant_id: string
          logo_path: string | null
          cover_path: string | null
          colors: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          tenant_id: string
          logo_path?: string | null
          cover_path?: string | null
          colors?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          tenant_id?: string
          logo_path?: string | null
          cover_path?: string | null
          colors?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_branding_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["tenant_id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          key: string
          value: Json
          updated_at: string
        }
        Insert: {
          key: string
          value: Json
          updated_at?: string
        }
        Update: {
          key?: string
          value?: Json
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: {
      organization_status:
        | "pending"
        | "needs_information"
        | "approved"
        | "active"
        | "suspended"
        | "disabled"
        | "archived"
        | "rejected"
    }
    CompositeTypes: Record<string, never>
  }
}
