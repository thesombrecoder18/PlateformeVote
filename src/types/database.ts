// Aligne sur les migrations Supabase S04 et S05.
// Regenerer des que la CLI locale est disponible :
// supabase gen types typescript --local > src/types/database.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type WorkspaceRequest = {
  id: string
  email: string
  contact: string
  organization: string
  details: string
  supplement: string | null
  locale: 'fr' | 'en'
  status: string
  verification_hash: string
  verification_expires_at: string
  tenant_id: string | null
  document_path: string | null
  created_at: string
}

type WorkspaceInvitation = {
  id: string
  email: string
  tenant_id: string | null
  code_hash: string
  expires_at: string
  delivery: 'pending' | 'accepted' | 'failed'
  consumed_at: string | null
  revoked_at: string | null
  created_at: string
}

type ReadTable<Row> = { Row: Row; Insert: never; Update: never; Relationships: [] }

export type Database = {
  public: {
    Tables: {
      workspace_requests: {
        Row: WorkspaceRequest
        Insert: Pick<WorkspaceRequest, 'id' | 'email' | 'contact' | 'organization' | 'details' | 'locale' | 'verification_hash' | 'document_path'>
        Update: never
        Relationships: []
      }
      workspace_invitations: {
        Row: WorkspaceInvitation
        Insert: never
        Update: Pick<WorkspaceInvitation, 'delivery'>
        Relationships: []
      }
      platform_administrators: ReadTable<{ user_id: string; active: boolean; created_at: string }>
      onboarding_audit: ReadTable<{
        id: number
        request_id: string | null
        actor_id: string | null
        event: string
        reason: string | null
        created_at: string
      }>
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
      election_draft_activity: {
        Row: {
          id: number
          election_id: string
          occurred_at: string
          event: 'created' | 'archived' | 'restored' | 'settings' | 'contests' | 'choices' | 'voters' | 'messages'
          affected_count: number
        }
        Insert: never
        Update: never
        Relationships: [{
          foreignKeyName: 'election_draft_activity_election_id_fkey'
          columns: ['election_id']
          isOneToOne: false
          referencedRelation: 'elections'
          referencedColumns: ['id']
        }]
      }
      election_messages: {
        Row: {
          election_id: string
          locale: 'fr' | 'en'
          kind: 'invitation' | 'reminder' | 'results'
          subject: string
          body: string
          revision: number
        }
        Insert: Omit<Database['public']['Tables']['election_messages']['Row'], 'revision'>
        Update: { subject?: string; body?: string }
        Relationships: []
      }
      election_voters: {
        Row: { id: string; election_id: string; email: string; eligible: boolean; revision: number }
        Insert: { election_id: string; email: string }
        Update: { email?: string; eligible?: boolean }
        Relationships: []
      }
      election_choices: {
        Row: {
          id: string
          contest_id: string
          title: string
          description: string
          position: number
          revision: number
        }
        Insert: Omit<Database['public']['Tables']['election_choices']['Row'], 'revision'>
        Update: Partial<
          Pick<Database['public']['Tables']['election_choices']['Row'], 'title' | 'description' | 'position'>
        >
        Relationships: [{
          foreignKeyName: 'election_choices_contest_id_fkey'
          columns: ['contest_id']
          isOneToOne: false
          referencedRelation: 'election_contests'
          referencedColumns: ['id']
        }]
      }
      election_contests: {
        Row: {
          id: string
          election_id: string
          title: string
          description: string
          kind: 'office' | 'question'
          position: number
          seats: number | null
          max_selections: number
          revision: number
        }
        Insert: Omit<Database['public']['Tables']['election_contests']['Row'], 'revision'>
        Update: Partial<Omit<Database['public']['Tables']['election_contests']['Row'], 'id' | 'election_id' | 'revision'>>
        Relationships: []
      }
      elections: {
        Row: {
          id: string
          tenant_id: string
          title: string
          starts_on: string | null
          ends_on: string | null
          status: 'draft' | 'archived'
          quorum_percent: number | null
          allow_blank_ballot: boolean
          blank_counts_toward_quorum: boolean
          tie_policy: 'runoff' | 'shared' | 'documented' | null
          tie_instructions: string | null
          brand_name: string | null
          brand_accent_color: string | null
          brand_support_email: string | null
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
          quorum_percent?: number | null
          allow_blank_ballot?: boolean
          blank_counts_toward_quorum?: boolean
          tie_policy?: 'runoff' | 'shared' | 'documented' | null
          tie_instructions?: string | null
          brand_name?: string | null
          brand_accent_color?: string | null
          brand_support_email?: string | null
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
          logo_png: string | null
          display_name: string | null
          accent_color: string | null
          support_email: string | null
          tenant_id: string
          logo_path: string | null
          cover_path: string | null
          colors: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          logo_png?: string | null
          display_name?: string | null
          accent_color?: string | null
          support_email?: string | null
          tenant_id: string
          logo_path?: string | null
          cover_path?: string | null
          colors?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          logo_png?: string | null
          display_name?: string | null
          accent_color?: string | null
          support_email?: string | null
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
    Functions: {
      invite_organization_manager: {
        Args: { p_tenant: string; p_email: string; p_hash: string }
        Returns: boolean
      }
      list_organization_team: {
        Args: { p_tenant: string; p_offset: number }
        Returns: { user_id: string; email: string | null; role: 'organization_admin' | 'election_manager' }[]
      }
      change_organization_member_role: {
        Args: { p_tenant: string; p_member: string; p_expected: string; p_role: string }
        Returns: boolean
      }
      find_election_draft_voters: {
        Args: { p_election: string; p_tenant: string; p_query: string }
        Returns: { id: string; email: string; eligible: boolean; page: number }[]
      }
      inspect_election_draft: {
        Args: { p_election: string; p_tenant: string }
        Returns: {
          missing_dates: boolean
          contest_count: number
          incomplete_contests: number
          eligible_count: number
          missing_tie_policy: boolean
          custom_messages: number
        }[]
      }
      search_election_drafts: {
        Args: { p_tenant: string; p_query: string; p_schedule: string; p_status?: string }
        Returns: Database['public']['Tables']['elections']['Row'][]
      }
      set_election_draft_archive: {
        Args: { p_election: string; p_tenant: string; p_version: string; p_archive: boolean }
        Returns: boolean
      }
      duplicate_election_draft: {
        Args: { p_source: string; p_destination: string; p_title: string }
        Returns: boolean
      }
      apply_election_template: {
        Args: { p_election: string; p_template: string; p_locale: string }
        Returns: boolean
      }
      is_platform_admin: { Args: Record<string, never>; Returns: boolean }
      list_platform_administrators: {
        Args: Record<string, never>
        Returns: { user_id: string; email: string; active: boolean }[]
      }
      onboarding_allow: { Args: { p_scope: string; p_subject: string; p_limit: number }; Returns: boolean }
      confirm_workspace_request: { Args: { p_hash: string }; Returns: boolean }
      access_workspace_document: { Args: { p_id: string }; Returns: string | null }
      workspace_invitation_delivery: { Args: { p_id: string }; Returns: string | null }
      supplement_workspace_request: { Args: { p_hash: string; p_details: string }; Returns: boolean }
      review_workspace_request: {
        Args: { p_id: string; p_action: string; p_reason: string; p_hash: string }
        Returns: string | null
      }
      change_platform_admin: {
        Args: { p_email: string | null; p_user: string | null; p_hash: string | null }
        Returns: boolean
      }
      accept_workspace_invitation: { Args: { p_hash: string }; Returns: string | null }
    }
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
