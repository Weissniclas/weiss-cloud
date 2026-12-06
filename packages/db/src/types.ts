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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          actor_id: string | null
          client_id: string | null
          created_at: string
          deal_id: string | null
          id: string
          org_id: string
          summary: string
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          client_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          org_id: string
          summary: string
          type: string
        }
        Update: {
          actor_id?: string | null
          client_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          org_id?: string
          summary?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "activities_deal_fk"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string | null
          id: string
          input_tokens: number
          model: string
          org_id: string
          output_tokens: number
          purpose: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          input_tokens?: number
          model: string
          org_id: string
          output_tokens?: number
          purpose: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          input_tokens?: number
          model?: string
          org_id?: string
          output_tokens?: number
          purpose?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_usage_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      approvals: {
        Row: {
          client_comment: string | null
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          org_id: string
          post_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["approval_status"]
          token_hash: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          client_comment?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          org_id: string
          post_id: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          token_hash: string
          viewed_at?: string | null
        }
        Update: {
          client_comment?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          org_id?: string
          post_id?: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          token_hash?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approvals_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_kits: {
        Row: {
          client_id: string
          colors: string[]
          donts: string | null
          dos: string | null
          fonts: string[]
          hashtag_sets: string[]
          logo_path: string | null
          org_id: string
          sample_captions: string | null
          tone_of_voice: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          colors?: string[]
          donts?: string | null
          dos?: string | null
          fonts?: string[]
          hashtag_sets?: string[]
          logo_path?: string | null
          org_id: string
          sample_captions?: string | null
          tone_of_voice?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          colors?: string[]
          donts?: string | null
          dos?: string | null
          fonts?: string[]
          hashtag_sets?: string[]
          logo_path?: string | null
          org_id?: string
          sample_captions?: string | null
          tone_of_voice?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_kits_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      client_assignments: {
        Row: {
          client_id: string
          created_at: string
          org_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          org_id: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          org_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_assignments_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      client_contacts: {
        Row: {
          client_id: string
          created_at: string
          email: string | null
          id: string
          is_primary: boolean
          name: string
          org_id: string
          phone: string | null
          position: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name: string
          org_id: string
          phone?: string | null
          position?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name?: string
          org_id?: string
          phone?: string | null
          position?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_contacts_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      clients: {
        Row: {
          address: string | null
          created_at: string
          id: string
          industry: string | null
          name: string
          org_id: string
          status: string
          updated_at: string
          vat_id: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          industry?: string | null
          name: string
          org_id: string
          status?: string
          updated_at?: string
          vat_id?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          industry?: string | null
          name?: string
          org_id?: string
          status?: string
          updated_at?: string
          vat_id?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          client_id: string
          created_at: string
          deliverables: NonNullable<Json>
          end_date: string | null
          id: string
          monthly_retainer_cents: number
          notes: string | null
          notice_period_days: number | null
          org_id: string
          package_id: string | null
          start_date: string
          status: Database["public"]["Enums"]["contract_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          deliverables?: NonNullable<Json>
          end_date?: string | null
          id?: string
          monthly_retainer_cents?: number
          notes?: string | null
          notice_period_days?: number | null
          org_id: string
          package_id?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["contract_status"]
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          deliverables?: NonNullable<Json>
          end_date?: string | null
          id?: string
          monthly_retainer_cents?: number
          notes?: string | null
          notice_period_days?: number | null
          org_id?: string
          package_id?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["contract_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "contracts_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      deals: {
        Row: {
          client_id: string | null
          closed_at: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          expected_close_date: string | null
          id: string
          lost_reason: string | null
          next_step: string | null
          next_step_at: string | null
          org_id: string
          owner_id: string | null
          package_id: string | null
          probability: number
          source: Database["public"]["Enums"]["lead_source"]
          stage: Database["public"]["Enums"]["deal_stage"]
          title: string
          updated_at: string
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          closed_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          expected_close_date?: string | null
          id?: string
          lost_reason?: string | null
          next_step?: string | null
          next_step_at?: string | null
          org_id: string
          owner_id?: string | null
          package_id?: string | null
          probability?: number
          source?: Database["public"]["Enums"]["lead_source"]
          stage?: Database["public"]["Enums"]["deal_stage"]
          title: string
          updated_at?: string
          value_cents?: number
        }
        Update: {
          client_id?: string | null
          closed_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          expected_close_date?: string | null
          id?: string
          lost_reason?: string | null
          next_step?: string | null
          next_step_at?: string | null
          org_id?: string
          owner_id?: string | null
          package_id?: string | null
          probability?: number
          source?: Database["public"]["Enums"]["lead_source"]
          stage?: Database["public"]["Enums"]["deal_stage"]
          title?: string
          updated_at?: string
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "deals_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          id: string
          invited_by: string | null
          org_id: string
          role: Database["public"]["Enums"]["member_role"]
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          id?: string
          invited_by?: string | null
          org_id: string
          role?: Database["public"]["Enums"]["member_role"]
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_by?: string | null
          org_id?: string
          role?: Database["public"]["Enums"]["member_role"]
        }
        Relationships: [
          {
            foreignKeyName: "invitations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          duration_sec: number | null
          error: string | null
          file_name: string
          frame_paths: string[]
          height: number | null
          id: string
          kind: Database["public"]["Enums"]["media_kind"]
          mime_type: string
          note: string | null
          org_id: string
          position: number
          post_id: string | null
          size_bytes: number
          status: Database["public"]["Enums"]["media_status"]
          storage_path: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          duration_sec?: number | null
          error?: string | null
          file_name: string
          frame_paths?: string[]
          height?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          mime_type: string
          note?: string | null
          org_id: string
          position?: number
          post_id?: string | null
          size_bytes: number
          status?: Database["public"]["Enums"]["media_status"]
          storage_path: string
          width?: number | null
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          duration_sec?: number | null
          error?: string | null
          file_name?: string
          frame_paths?: string[]
          height?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          mime_type?: string
          note?: string | null
          org_id?: string
          position?: number
          post_id?: string | null
          size_bytes?: number
          status?: Database["public"]["Enums"]["media_status"]
          storage_path?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "media_assets_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          client_id: string | null
          created_at: string
          org_id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          org_id: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          org_id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          author_id: string | null
          body: string
          client_id: string
          created_at: string
          id: string
          org_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          client_id: string
          created_at?: string
          id?: string
          org_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          client_id?: string
          created_at?: string
          id?: string
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      onboarding_tasks: {
        Row: {
          client_id: string
          created_at: string
          done: boolean
          due_date: string | null
          id: string
          org_id: string
          position: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          org_id: string
          position?: number
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          org_id?: string
          position?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_tasks_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      packages: {
        Row: {
          active: boolean
          created_at: string
          deliverables: NonNullable<Json>
          description: string | null
          id: string
          monthly_price_cents: number
          name: string
          org_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          deliverables?: NonNullable<Json>
          description?: string | null
          id?: string
          monthly_price_cents?: number
          name: string
          org_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          deliverables?: NonNullable<Json>
          description?: string | null
          id?: string
          monthly_price_cents?: number
          name?: string
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      post_targets: {
        Row: {
          attempts: number
          caption_override: string | null
          created_at: string
          external_id: string | null
          format: string
          id: string
          last_error: string | null
          org_id: string
          permalink: string | null
          post_id: string
          published_at: string | null
          social_account_id: string
          status: Database["public"]["Enums"]["post_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          caption_override?: string | null
          created_at?: string
          external_id?: string | null
          format: string
          id?: string
          last_error?: string | null
          org_id: string
          permalink?: string | null
          post_id: string
          published_at?: string | null
          social_account_id: string
          status?: Database["public"]["Enums"]["post_status"]
          updated_at?: string
        }
        Update: {
          attempts?: number
          caption_override?: string | null
          created_at?: string
          external_id?: string | null
          format?: string
          id?: string
          last_error?: string | null
          org_id?: string
          permalink?: string | null
          post_id?: string
          published_at?: string | null
          social_account_id?: string
          status?: Database["public"]["Enums"]["post_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_targets_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_targets_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_targets_social_account_id_fkey"
            columns: ["social_account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      posting_slots: {
        Row: {
          active: boolean
          client_id: string
          created_at: string
          id: string
          org_id: string
          platforms: Database["public"]["Enums"]["platform"][]
          time_of_day: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          client_id: string
          created_at?: string
          id?: string
          org_id: string
          platforms?: Database["public"]["Enums"]["platform"][]
          time_of_day: string
          weekday: number
        }
        Update: {
          active?: boolean
          client_id?: string
          created_at?: string
          id?: string
          org_id?: string
          platforms?: Database["public"]["Enums"]["platform"][]
          time_of_day?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "posting_slots_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      posts: {
        Row: {
          assignee_id: string | null
          caption: string | null
          caption_overrides: NonNullable<Json>
          client_id: string
          created_at: string
          created_by: string | null
          first_comment: string | null
          format: Database["public"]["Enums"]["post_format"]
          id: string
          org_id: string
          platforms: Database["public"]["Enums"]["platform"][]
          published_at: string | null
          scheduled_at: string | null
          status: Database["public"]["Enums"]["post_status"]
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          caption?: string | null
          caption_overrides?: NonNullable<Json>
          client_id: string
          created_at?: string
          created_by?: string | null
          first_comment?: string | null
          format?: Database["public"]["Enums"]["post_format"]
          id?: string
          org_id: string
          platforms?: Database["public"]["Enums"]["platform"][]
          published_at?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["post_status"]
          title?: string | null
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          caption?: string | null
          caption_overrides?: NonNullable<Json>
          client_id?: string
          created_at?: string
          created_by?: string | null
          first_comment?: string | null
          format?: Database["public"]["Enums"]["post_format"]
          id?: string
          org_id?: string
          platforms?: Database["public"]["Enums"]["platform"][]
          published_at?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["post_status"]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_client_org_fk"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "posts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      social_accounts: {
        Row: {
          client_id: string
          created_at: string
          display_name: string | null
          external_account_id: string
          id: string
          org_id: string
          platform: Database["public"]["Enums"]["platform"]
          status: string
          token_expires_at: string | null
          updated_at: string
          vault_secret_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          display_name?: string | null
          external_account_id: string
          id?: string
          org_id: string
          platform: Database["public"]["Enums"]["platform"]
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          vault_secret_id?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          display_name?: string | null
          external_account_id?: string
          id?: string
          org_id?: string
          platform?: Database["public"]["Enums"]["platform"]
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          vault_secret_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_accounts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_accounts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_devices: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string | null
          name: string
          org_id: string
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string | null
          name?: string
          org_id: string
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string | null
          name?: string
          org_id?: string
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_devices_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_pairings: {
        Row: {
          created_at: string
          device_name: string
          expires_at: string
          id: string
          org_id: string | null
          poll_secret_hash: string
          status: string
          user_code: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_name?: string
          expires_at?: string
          id?: string
          org_id?: string | null
          poll_secret_hash: string
          status?: string
          user_code: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_name?: string
          expires_at?: string
          id?: string
          org_id?: string | null
          poll_secret_hash?: string
          status?: string
          user_code?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sync_pairings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      video_edits: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          exported_at: string | null
          format: Database["public"]["Enums"]["video_format"]
          id: string
          org_id: string
          post_id: string | null
          timeline: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          exported_at?: string | null
          format?: Database["public"]["Enums"]["video_format"]
          id?: string
          org_id: string
          post_id?: string | null
          timeline?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          exported_at?: string | null
          format?: Database["public"]["Enums"]["video_format"]
          id?: string
          org_id?: string
          post_id?: string | null
          timeline?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_edits_client_id_org_id_fkey"
            columns: ["client_id", "org_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "video_edits_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitations: { Args: Record<PropertyKey, never>; Returns: number }
      can_bootstrap: { Args: Record<PropertyKey, never>; Returns: boolean }
      create_organization: { Args: { _name: string }; Returns: string }
      win_deal: { Args: { _deal: string }; Returns: string }
    }
    Enums: {
      approval_status: "pending" | "approved" | "changes_requested" | "revoked"
      contract_status: "draft" | "active" | "ended"
      deal_stage:
        | "new"
        | "contacted"
        | "meeting"
        | "proposal"
        | "negotiation"
        | "won"
        | "lost"
      lead_source:
        | "website"
        | "instagram"
        | "referral"
        | "cold_outreach"
        | "ads"
        | "event"
        | "other"
      media_kind: "post" | "raw"
      media_status: "uploaded" | "processing" | "planned" | "failed"
      member_role: "owner" | "admin" | "member" | "freelancer" | "client"
      platform: "instagram" | "facebook" | "tiktok" | "linkedin" | "youtube"
      post_format: "feed" | "carousel" | "reel" | "story" | "short" | "video"
      post_status:
        | "idea"
        | "in_progress"
        | "internal_review"
        | "client_review"
        | "approved"
        | "scheduled"
        | "publishing"
        | "published"
        | "failed"
      video_format: "9:16" | "1:1" | "4:5" | "16:9"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      approval_status: ["pending", "approved", "changes_requested", "revoked"],
      contract_status: ["draft", "active", "ended"],
      deal_stage: [
        "new",
        "contacted",
        "meeting",
        "proposal",
        "negotiation",
        "won",
        "lost",
      ],
      lead_source: [
        "website",
        "instagram",
        "referral",
        "cold_outreach",
        "ads",
        "event",
        "other",
      ],
      media_kind: ["post", "raw"],
      media_status: ["uploaded", "processing", "planned", "failed"],
      member_role: ["owner", "admin", "member", "freelancer", "client"],
      platform: ["instagram", "facebook", "tiktok", "linkedin", "youtube"],
      post_format: ["feed", "carousel", "reel", "story", "short", "video"],
      post_status: [
        "idea",
        "in_progress",
        "internal_review",
        "client_review",
        "approved",
        "scheduled",
        "publishing",
        "published",
        "failed",
      ],
      video_format: ["9:16", "1:1", "4:5", "16:9"],
    },
  },
} as const
