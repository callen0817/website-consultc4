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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      acquisition_runs: {
        Row: {
          detail: NonNullable<Json>
          error_text: string | null
          finished_at: string | null
          id: string
          records_created: number
          records_examined: number
          records_skipped: number
          records_updated: number
          run_date: string
          source_slug: string | null
          started_at: string
          status: string
          step: string
          sweep_id: string | null
          triggered_by: string
        }
        ComputedFields: never
        Insert: {
          detail?: NonNullable<Json>
          error_text?: string | null
          finished_at?: string | null
          id?: string
          records_created?: number
          records_examined?: number
          records_skipped?: number
          records_updated?: number
          run_date?: string
          source_slug?: string | null
          started_at?: string
          status?: string
          step: string
          sweep_id?: string | null
          triggered_by?: string
        }
        Update: {
          detail?: NonNullable<Json>
          error_text?: string | null
          finished_at?: string | null
          id?: string
          records_created?: number
          records_examined?: number
          records_skipped?: number
          records_updated?: number
          run_date?: string
          source_slug?: string | null
          started_at?: string
          status?: string
          step?: string
          sweep_id?: string | null
          triggered_by?: string
        }
        Relationships: []
      }
      action_packages: {
        Row: {
          action_timing: string | null
          actionability: string
          actionability_reasons: string[]
          capture_method: string | null
          created_at: string
          deadline_date: string | null
          evidence: NonNullable<Json>
          evidence_fingerprint: string
          id: string
          is_current: boolean
          is_test: boolean
          lead_id: string | null
          next_action: string | null
          next_action_reason: string | null
          opportunity_id: string | null
          outdated: boolean
          outdated_reasons: string[]
          package: NonNullable<Json>
          pricing: NonNullable<Json>
          pricing_missing: string[]
          pricing_status: string | null
          recipient: NonNullable<Json>
          service_delivery: string | null
          service_match: string[]
          territory_distance_miles: number | null
          territory_result: string | null
          territory_tier: string | null
          updated_at: string
          version: number
          why_it_matters: string | null
        }
        ComputedFields: never
        Insert: {
          action_timing?: string | null
          actionability: string
          actionability_reasons?: string[]
          capture_method?: string | null
          created_at?: string
          deadline_date?: string | null
          evidence?: NonNullable<Json>
          evidence_fingerprint: string
          id?: string
          is_current?: boolean
          is_test?: boolean
          lead_id?: string | null
          next_action?: string | null
          next_action_reason?: string | null
          opportunity_id?: string | null
          outdated?: boolean
          outdated_reasons?: string[]
          package?: NonNullable<Json>
          pricing?: NonNullable<Json>
          pricing_missing?: string[]
          pricing_status?: string | null
          recipient?: NonNullable<Json>
          service_delivery?: string | null
          service_match?: string[]
          territory_distance_miles?: number | null
          territory_result?: string | null
          territory_tier?: string | null
          updated_at?: string
          version?: number
          why_it_matters?: string | null
        }
        Update: {
          action_timing?: string | null
          actionability?: string
          actionability_reasons?: string[]
          capture_method?: string | null
          created_at?: string
          deadline_date?: string | null
          evidence?: NonNullable<Json>
          evidence_fingerprint?: string
          id?: string
          is_current?: boolean
          is_test?: boolean
          lead_id?: string | null
          next_action?: string | null
          next_action_reason?: string | null
          opportunity_id?: string | null
          outdated?: boolean
          outdated_reasons?: string[]
          package?: NonNullable<Json>
          pricing?: NonNullable<Json>
          pricing_missing?: string[]
          pricing_status?: string | null
          recipient?: NonNullable<Json>
          service_delivery?: string | null
          service_match?: string[]
          territory_distance_miles?: number | null
          territory_result?: string | null
          territory_tier?: string | null
          updated_at?: string
          version?: number
          why_it_matters?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "action_packages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_packages_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      activities: {
        Row: {
          created_at: string
          created_by: string | null
          detail: string | null
          id: string
          kind: string
          lead_id: string | null
          payload: NonNullable<Json>
          project_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          detail?: string | null
          id?: string
          kind: string
          lead_id?: string | null
          payload?: NonNullable<Json>
          project_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          detail?: string | null
          id?: string
          kind?: string
          lead_id?: string | null
          payload?: NonNullable<Json>
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          active: boolean
          channel: string | null
          created_at: string
          id: string
          landing_variant: string | null
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          channel?: string | null
          created_at?: string
          id?: string
          landing_variant?: string | null
          name: string
          slug: string
        }
        Update: {
          active?: boolean
          channel?: string | null
          created_at?: string
          id?: string
          landing_variant?: string | null
          name?: string
          slug?: string
        }
        Relationships: []
      }
      capture_recommendations: {
        Row: {
          accuracy_note: string | null
          created_at: string
          equipment: string | null
          id: string
          lead_id: string | null
          method: string
          rationale: string[]
        }
        ComputedFields: never
        Insert: {
          accuracy_note?: string | null
          created_at?: string
          equipment?: string | null
          id?: string
          lead_id?: string | null
          method: string
          rationale?: string[]
        }
        Update: {
          accuracy_note?: string | null
          created_at?: string
          equipment?: string | null
          id?: string
          lead_id?: string | null
          method?: string
          rationale?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "capture_recommendations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          company_id: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      compound_evidence: {
        Row: {
          affected_project_count: number | null
          affected_property_count: number | null
          company_id: string | null
          compound_type: string
          created_at: string
          dedupe_key: string
          elapsed_days: number | null
          event_count: number | null
          event_date: string | null
          event_id: string | null
          event_signal_id: string | null
          event_type: string | null
          id: string
          intersection_basis: string | null
          link_method: string
          permit_date: string | null
          permit_signal_ids: string[]
          permit_type: string | null
          project_id: string | null
          property_id: string | null
          reason: string
          service_relevance_match: string[]
          supporting_project_ids: string[]
          supporting_signal_ids: string[]
          time_window_days: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affected_project_count?: number | null
          affected_property_count?: number | null
          company_id?: string | null
          compound_type: string
          created_at?: string
          dedupe_key: string
          elapsed_days?: number | null
          event_count?: number | null
          event_date?: string | null
          event_id?: string | null
          event_signal_id?: string | null
          event_type?: string | null
          id?: string
          intersection_basis?: string | null
          link_method?: string
          permit_date?: string | null
          permit_signal_ids?: string[]
          permit_type?: string | null
          project_id?: string | null
          property_id?: string | null
          reason: string
          service_relevance_match?: string[]
          supporting_project_ids?: string[]
          supporting_signal_ids?: string[]
          time_window_days?: number | null
          updated_at?: string
        }
        Update: {
          affected_project_count?: number | null
          affected_property_count?: number | null
          company_id?: string | null
          compound_type?: string
          created_at?: string
          dedupe_key?: string
          elapsed_days?: number | null
          event_count?: number | null
          event_date?: string | null
          event_id?: string | null
          event_signal_id?: string | null
          event_type?: string | null
          id?: string
          intersection_basis?: string | null
          link_method?: string
          permit_date?: string | null
          permit_signal_ids?: string[]
          permit_type?: string | null
          project_id?: string | null
          property_id?: string | null
          reason?: string
          service_relevance_match?: string[]
          supporting_project_ids?: string[]
          supporting_signal_ids?: string[]
          time_window_days?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compound_evidence_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compound_evidence_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_company_metrics"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "compound_evidence_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "intel_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compound_evidence_event_signal_id_fkey"
            columns: ["event_signal_id"]
            isOneToOne: false
            referencedRelation: "event_signals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compound_evidence_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "intel_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compound_evidence_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "intel_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      compounding_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          dry_run: boolean
          error: string | null
          id: string
          started_at: string
          stats: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          dry_run?: boolean
          error?: string | null
          id?: string
          started_at?: string
          stats?: NonNullable<Json>
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          dry_run?: boolean
          error?: string | null
          id?: string
          started_at?: string
          stats?: NonNullable<Json>
          status?: string
        }
        Relationships: []
      }
      contact_candidates: {
        Row: {
          company_id: string | null
          company_name: string | null
          company_reused: boolean
          contact_form_url: string | null
          contactability: string[]
          created_at: string
          email: string | null
          email_kind: string | null
          entity_type_review: boolean
          evidence: Json | null
          history: NonNullable<Json>
          id: string
          observed_at: string | null
          opportunity_id: string
          person_name: string | null
          person_title: string | null
          phone: string | null
          project_relationship: string | null
          result_state: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          run_id: string | null
          selection_reason: string | null
          source: string | null
          source_url: string | null
          target_role: string | null
          updated_at: string
          verification_at: string | null
          verification_provider: string | null
          verification_result: string | null
          why_this_person: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          company_name?: string | null
          company_reused?: boolean
          contact_form_url?: string | null
          contactability?: string[]
          created_at?: string
          email?: string | null
          email_kind?: string | null
          entity_type_review?: boolean
          evidence?: Json | null
          history?: NonNullable<Json>
          id?: string
          observed_at?: string | null
          opportunity_id: string
          person_name?: string | null
          person_title?: string | null
          phone?: string | null
          project_relationship?: string | null
          result_state: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          selection_reason?: string | null
          source?: string | null
          source_url?: string | null
          target_role?: string | null
          updated_at?: string
          verification_at?: string | null
          verification_provider?: string | null
          verification_result?: string | null
          why_this_person?: string | null
        }
        Update: {
          company_id?: string | null
          company_name?: string | null
          company_reused?: boolean
          contact_form_url?: string | null
          contactability?: string[]
          created_at?: string
          email?: string | null
          email_kind?: string | null
          entity_type_review?: boolean
          evidence?: Json | null
          history?: NonNullable<Json>
          id?: string
          observed_at?: string | null
          opportunity_id?: string
          person_name?: string | null
          person_title?: string | null
          phone?: string | null
          project_relationship?: string | null
          result_state?: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          selection_reason?: string | null
          source?: string | null
          source_url?: string | null
          target_role?: string | null
          updated_at?: string
          verification_at?: string | null
          verification_provider?: string | null
          verification_result?: string | null
          why_this_person?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_candidates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_candidates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_company_metrics"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "contact_candidates_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_candidates_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "contact_pilot_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_pilot_runs: {
        Row: {
          created_at: string
          id: string
          label: string
          lease_expires_at: string | null
          lease_holder: string | null
          metrics: Json | null
          opportunity_ids: string[]
          processed_ids: string[]
          selection: Json | null
          status: string
          updated_at: string
          usage: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          lease_expires_at?: string | null
          lease_holder?: string | null
          metrics?: Json | null
          opportunity_ids: string[]
          processed_ids?: string[]
          selection?: Json | null
          status?: string
          updated_at?: string
          usage?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          lease_expires_at?: string | null
          lease_holder?: string | null
          metrics?: Json | null
          opportunity_ids?: string[]
          processed_ids?: string[]
          selection?: Json | null
          status?: string
          updated_at?: string
          usage?: NonNullable<Json>
        }
        Relationships: []
      }
      contact_queue: {
        Row: {
          attempts: number
          contactability_state: string | null
          email_evidence_class: string | null
          evidence_signature: string | null
          last_attempt_at: string | null
          last_candidate_id: string | null
          last_result: string | null
          next_retry_at: string | null
          opportunity_id: string
          state: string
          sweep_version: string | null
          tier: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          contactability_state?: string | null
          email_evidence_class?: string | null
          evidence_signature?: string | null
          last_attempt_at?: string | null
          last_candidate_id?: string | null
          last_result?: string | null
          next_retry_at?: string | null
          opportunity_id: string
          state?: string
          sweep_version?: string | null
          tier: number
          updated_at?: string
        }
        Update: {
          attempts?: number
          contactability_state?: string | null
          email_evidence_class?: string | null
          evidence_signature?: string | null
          last_attempt_at?: string | null
          last_candidate_id?: string | null
          last_result?: string | null
          next_retry_at?: string | null
          opportunity_id?: string
          state?: string
          sweep_version?: string | null
          tier?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_queue_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: true
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      contractor_capabilities: {
        Row: {
          contractor_id: string | null
          equipment_slug: string
          id: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          contractor_id?: string | null
          equipment_slug: string
          id?: string
          notes?: string | null
        }
        Update: {
          contractor_id?: string | null
          equipment_slug?: string
          id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contractor_capabilities_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["id"]
          },
        ]
      }
      contractors: {
        Row: {
          active: boolean
          created_at: string
          day_rate: number | null
          email: string | null
          id: string
          market: string | null
          name: string
          notes: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          day_rate?: number | null
          email?: string | null
          id?: string
          market?: string | null
          name: string
          notes?: string | null
          phone?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          day_rate?: number | null
          email?: string | null
          id?: string
          market?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      document_templates: {
        Row: {
          active: boolean
          blocks: NonNullable<Json>
          created_at: string
          id: string
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          blocks?: NonNullable<Json>
          created_at?: string
          id?: string
          kind: string
          name: string
        }
        Update: {
          active?: boolean
          blocks?: NonNullable<Json>
          created_at?: string
          id?: string
          kind?: string
          name?: string
        }
        Relationships: []
      }
      equipment_types: {
        Row: {
          active: boolean
          id: string
          manufacturer: string | null
          method: string
          name: string
          notes: string | null
          slug: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          manufacturer?: string | null
          method: string
          name: string
          notes?: string | null
          slug: string
        }
        Update: {
          active?: boolean
          id?: string
          manufacturer?: string | null
          method?: string
          name?: string
          notes?: string | null
          slug?: string
        }
        Relationships: []
      }
      estimate_line_items: {
        Row: {
          basis: string | null
          estimate_id: string | null
          high_amount: number | null
          id: string
          internal_only: boolean
          label: string
          low_amount: number | null
          quantity: number | null
          rate: number | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          basis?: string | null
          estimate_id?: string | null
          high_amount?: number | null
          id?: string
          internal_only?: boolean
          label: string
          low_amount?: number | null
          quantity?: number | null
          rate?: number | null
          sort_order?: number
        }
        Update: {
          basis?: string | null
          estimate_id?: string | null
          high_amount?: number | null
          id?: string
          internal_only?: boolean
          label?: string
          low_amount?: number | null
          quantity?: number | null
          rate?: number | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "estimate_line_items_estimate_id_fkey"
            columns: ["estimate_id"]
            isOneToOne: false
            referencedRelation: "estimates"
            referencedColumns: ["id"]
          },
        ]
      }
      estimates: {
        Row: {
          created_at: string
          high_total: number | null
          id: string
          internal_cost_total: number | null
          lead_id: string | null
          low_total: number | null
          margin_estimate: number | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          high_total?: number | null
          id?: string
          internal_cost_total?: number | null
          lead_id?: string | null
          low_total?: number | null
          margin_estimate?: number | null
          version?: number
        }
        Update: {
          created_at?: string
          high_total?: number | null
          id?: string
          internal_cost_total?: number | null
          lead_id?: string | null
          low_total?: number | null
          margin_estimate?: number | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "estimates_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      event_signal_links: {
        Row: {
          confidence: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          link_method: string
          match_basis: string | null
          relationship: string
          signal_id: string
          source: string | null
          source_record: string | null
        }
        ComputedFields: never
        Insert: {
          confidence: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          link_method: string
          match_basis?: string | null
          relationship: string
          signal_id: string
          source?: string | null
          source_record?: string | null
        }
        Update: {
          confidence?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          link_method?: string
          match_basis?: string | null
          relationship?: string
          signal_id?: string
          source?: string | null
          source_record?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_signal_links_signal_id_fkey"
            columns: ["signal_id"]
            isOneToOne: false
            referencedRelation: "event_signals"
            referencedColumns: ["id"]
          },
        ]
      }
      event_signals: {
        Row: {
          created_at: string
          declaration_status: string | null
          detected_at: string
          event_id: string
          event_type: string | null
          geometry: Json | null
          geometry_hash: string | null
          geometry_type: string | null
          id: string
          intent_strength: string | null
          is_demo: boolean
          magnitude: number | null
          metadata: NonNullable<Json>
          raw_payload: NonNullable<Json>
          retrieved_at: string | null
          service_relevance: string[]
          service_relevance_reasons: string[]
          severity: string | null
          signal_date: string | null
          signal_type: string | null
          source: string
          source_agency: string | null
          source_dataset: string | null
          source_record_id: string | null
          source_url: string | null
          summary: string | null
          trigger: string | null
          trigger_date: string | null
          trigger_slug: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          declaration_status?: string | null
          detected_at?: string
          event_id: string
          event_type?: string | null
          geometry?: Json | null
          geometry_hash?: string | null
          geometry_type?: string | null
          id?: string
          intent_strength?: string | null
          is_demo?: boolean
          magnitude?: number | null
          metadata?: NonNullable<Json>
          raw_payload?: NonNullable<Json>
          retrieved_at?: string | null
          service_relevance?: string[]
          service_relevance_reasons?: string[]
          severity?: string | null
          signal_date?: string | null
          signal_type?: string | null
          source: string
          source_agency?: string | null
          source_dataset?: string | null
          source_record_id?: string | null
          source_url?: string | null
          summary?: string | null
          trigger?: string | null
          trigger_date?: string | null
          trigger_slug?: string | null
        }
        Update: {
          created_at?: string
          declaration_status?: string | null
          detected_at?: string
          event_id?: string
          event_type?: string | null
          geometry?: Json | null
          geometry_hash?: string | null
          geometry_type?: string | null
          id?: string
          intent_strength?: string | null
          is_demo?: boolean
          magnitude?: number | null
          metadata?: NonNullable<Json>
          raw_payload?: NonNullable<Json>
          retrieved_at?: string | null
          service_relevance?: string[]
          service_relevance_reasons?: string[]
          severity?: string | null
          signal_date?: string | null
          signal_type?: string | null
          source?: string
          source_agency?: string | null
          source_dataset?: string | null
          source_record_id?: string | null
          source_url?: string | null
          summary?: string | null
          trigger?: string | null
          trigger_date?: string | null
          trigger_slug?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_signals_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "intel_events"
            referencedColumns: ["id"]
          },
        ]
      }
      federal_notice_candidates: {
        Row: {
          agency: string | null
          became_opportunity: boolean
          city: string | null
          contact_available: boolean
          decision_reason: string | null
          delivery_type: string | null
          expired: boolean
          id: string
          intent_strength: string | null
          naics_codes: string[]
          notice_id: string
          notice_type: string | null
          office: string | null
          posted_date: string | null
          psc_code: string | null
          raw: NonNullable<Json>
          reasons: string[]
          relevance: string
          response_deadline: string | null
          retrieved_at: string
          service_match: string[]
          set_aside: string | null
          source_url: string | null
          state: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          agency?: string | null
          became_opportunity?: boolean
          city?: string | null
          contact_available?: boolean
          decision_reason?: string | null
          delivery_type?: string | null
          expired?: boolean
          id?: string
          intent_strength?: string | null
          naics_codes?: string[]
          notice_id: string
          notice_type?: string | null
          office?: string | null
          posted_date?: string | null
          psc_code?: string | null
          raw?: NonNullable<Json>
          reasons?: string[]
          relevance: string
          response_deadline?: string | null
          retrieved_at?: string
          service_match?: string[]
          set_aside?: string | null
          source_url?: string | null
          state?: string | null
          title?: string | null
        }
        Update: {
          agency?: string | null
          became_opportunity?: boolean
          city?: string | null
          contact_available?: boolean
          decision_reason?: string | null
          delivery_type?: string | null
          expired?: boolean
          id?: string
          intent_strength?: string | null
          naics_codes?: string[]
          notice_id?: string
          notice_type?: string | null
          office?: string | null
          posted_date?: string | null
          psc_code?: string | null
          raw?: NonNullable<Json>
          reasons?: string[]
          relevance?: string
          response_deadline?: string | null
          retrieved_at?: string
          service_match?: string[]
          set_aside?: string | null
          source_url?: string | null
          state?: string | null
          title?: string | null
        }
        Relationships: []
      }
      funnel_events: {
        Row: {
          campaign: string | null
          campaign_slug: string | null
          created_at: string
          event: string
          id: string
          landing_page: string | null
          landing_variant: string | null
          lead_id: string | null
          lead_reference: string | null
          payload: NonNullable<Json>
          session_id: string | null
          step: string | null
        }
        ComputedFields: never
        Insert: {
          campaign?: string | null
          campaign_slug?: string | null
          created_at?: string
          event: string
          id?: string
          landing_page?: string | null
          landing_variant?: string | null
          lead_id?: string | null
          lead_reference?: string | null
          payload?: NonNullable<Json>
          session_id?: string | null
          step?: string | null
        }
        Update: {
          campaign?: string | null
          campaign_slug?: string | null
          created_at?: string
          event?: string
          id?: string
          landing_page?: string | null
          landing_variant?: string | null
          lead_id?: string | null
          lead_reference?: string | null
          payload?: NonNullable<Json>
          session_id?: string | null
          step?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "funnel_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_companies: {
        Row: {
          business_address: string | null
          canonical_name: string
          city: string | null
          company_type: string | null
          contact_form_url: string | null
          country: string | null
          created_at: string
          domain: string | null
          domain_confirmed_at: string | null
          domain_method: string | null
          email: string | null
          enriched_at: string | null
          enrichment_detail: Json | null
          enrichment_status: string | null
          id: string
          normalized_name: string
          phone: string | null
          review_required: boolean
          source_confidence: string
          state: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          business_address?: string | null
          canonical_name: string
          city?: string | null
          company_type?: string | null
          contact_form_url?: string | null
          country?: string | null
          created_at?: string
          domain?: string | null
          domain_confirmed_at?: string | null
          domain_method?: string | null
          email?: string | null
          enriched_at?: string | null
          enrichment_detail?: Json | null
          enrichment_status?: string | null
          id?: string
          normalized_name: string
          phone?: string | null
          review_required?: boolean
          source_confidence?: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          business_address?: string | null
          canonical_name?: string
          city?: string | null
          company_type?: string | null
          contact_form_url?: string | null
          country?: string | null
          created_at?: string
          domain?: string | null
          domain_confirmed_at?: string | null
          domain_method?: string | null
          email?: string | null
          enriched_at?: string | null
          enrichment_detail?: Json | null
          enrichment_status?: string | null
          id?: string
          normalized_name?: string
          phone?: string | null
          review_required?: boolean
          source_confidence?: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      intel_company_aliases: {
        Row: {
          alias: string
          company_id: string
          confidence: string
          created_at: string
          id: string
          normalized_alias: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          alias: string
          company_id: string
          confidence?: string
          created_at?: string
          id?: string
          normalized_alias: string
          source?: string | null
        }
        Update: {
          alias?: string
          company_id?: string
          confidence?: string
          created_at?: string
          id?: string
          normalized_alias?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_company_aliases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intel_company_aliases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_company_metrics"
            referencedColumns: ["company_id"]
          },
        ]
      }
      intel_contacts: {
        Row: {
          company_id: string | null
          confidence: string
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          source: string | null
          source_url: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          confidence?: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          source?: string | null
          source_url?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          confidence?: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          source?: string | null
          source_url?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intel_contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intel_contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_company_metrics"
            referencedColumns: ["company_id"]
          },
        ]
      }
      intel_event_properties: {
        Row: {
          confidence: string
          created_at: string
          event_id: string
          evidence: string | null
          exposure_basis: string | null
          id: string
          property_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: string
          created_at?: string
          event_id: string
          evidence?: string | null
          exposure_basis?: string | null
          id?: string
          property_id: string
        }
        Update: {
          confidence?: string
          created_at?: string
          event_id?: string
          evidence?: string | null
          exposure_basis?: string | null
          id?: string
          property_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "intel_event_properties_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "intel_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intel_event_properties_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "intel_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_events: {
        Row: {
          affected_jurisdictions: NonNullable<Json>
          created_at: string
          declaration_status: string | null
          ends_at: string | null
          event_type: string
          geometry: Json | null
          geometry_hash: string | null
          geometry_note: string | null
          geometry_source_note: string | null
          geometry_type: string | null
          id: string
          magnitude: number | null
          official_name: string | null
          raw_payload: NonNullable<Json>
          retrieved_at: string | null
          service_relevance: string[]
          service_relevance_reasons: string[]
          severity: string | null
          source: string | null
          source_event_id: string | null
          source_updated_at: string | null
          source_url: string | null
          starts_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affected_jurisdictions?: NonNullable<Json>
          created_at?: string
          declaration_status?: string | null
          ends_at?: string | null
          event_type: string
          geometry?: Json | null
          geometry_hash?: string | null
          geometry_note?: string | null
          geometry_source_note?: string | null
          geometry_type?: string | null
          id?: string
          magnitude?: number | null
          official_name?: string | null
          raw_payload?: NonNullable<Json>
          retrieved_at?: string | null
          service_relevance?: string[]
          service_relevance_reasons?: string[]
          severity?: string | null
          source?: string | null
          source_event_id?: string | null
          source_updated_at?: string | null
          source_url?: string | null
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          affected_jurisdictions?: NonNullable<Json>
          created_at?: string
          declaration_status?: string | null
          ends_at?: string | null
          event_type?: string
          geometry?: Json | null
          geometry_hash?: string | null
          geometry_note?: string | null
          geometry_source_note?: string | null
          geometry_type?: string | null
          id?: string
          magnitude?: number | null
          official_name?: string | null
          raw_payload?: NonNullable<Json>
          retrieved_at?: string | null
          service_relevance?: string[]
          service_relevance_reasons?: string[]
          severity?: string | null
          source?: string | null
          source_event_id?: string | null
          source_updated_at?: string | null
          source_url?: string | null
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      intel_identity_reviews: {
        Row: {
          candidate_id: string | null
          created_at: string
          detail: string | null
          entity_id: string | null
          entity_type: string
          id: string
          reason: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id?: string | null
          created_at?: string
          detail?: string | null
          entity_id?: string | null
          entity_type: string
          id?: string
          reason: string
          status?: string
          updated_at?: string
        }
        Update: {
          candidate_id?: string | null
          created_at?: string
          detail?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          reason?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      intel_project_companies: {
        Row: {
          company_id: string
          confidence: string
          created_at: string
          id: string
          link_method: string
          project_id: string
          review_required: boolean
          role: string
          source: string | null
          source_field: string | null
          source_record: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          confidence?: string
          created_at?: string
          id?: string
          link_method?: string
          project_id: string
          review_required?: boolean
          role: string
          source?: string | null
          source_field?: string | null
          source_record?: string | null
        }
        Update: {
          company_id?: string
          confidence?: string
          created_at?: string
          id?: string
          link_method?: string
          project_id?: string
          review_required?: boolean
          role?: string
          source?: string | null
          source_field?: string | null
          source_record?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_project_companies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intel_project_companies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_company_metrics"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "intel_project_companies_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "intel_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_projects: {
        Row: {
          created_at: string
          description: string | null
          external_ref: string | null
          filing_date: string | null
          id: string
          known_acres: number | null
          known_construction_value: number | null
          known_sf: number | null
          name: string
          permit_applied_date: string | null
          permit_issued_date: string | null
          project_type: string | null
          property_id: string | null
          service_delivery_type: string
          solicitation_date: string | null
          source_confidence: string
          start_date: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          external_ref?: string | null
          filing_date?: string | null
          id?: string
          known_acres?: number | null
          known_construction_value?: number | null
          known_sf?: number | null
          name: string
          permit_applied_date?: string | null
          permit_issued_date?: string | null
          project_type?: string | null
          property_id?: string | null
          service_delivery_type?: string
          solicitation_date?: string | null
          source_confidence?: string
          start_date?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          external_ref?: string | null
          filing_date?: string | null
          id?: string
          known_acres?: number | null
          known_construction_value?: number | null
          known_sf?: number | null
          name?: string
          permit_applied_date?: string | null
          permit_issued_date?: string | null
          project_type?: string | null
          property_id?: string | null
          service_delivery_type?: string
          solicitation_date?: string | null
          source_confidence?: string
          start_date?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intel_projects_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "intel_properties"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_properties: {
        Row: {
          bin: string | null
          block: string | null
          building_sf: number | null
          city: string | null
          country: string | null
          created_at: string
          geometry: Json | null
          geometry_source: string | null
          geometry_type: string | null
          id: string
          latitude: number | null
          longitude: number | null
          lot: string | null
          lot_acres: number | null
          normalized_address: string
          parcel_apn: string | null
          postal_code: string | null
          property_type: string | null
          source_address: string | null
          source_confidence: string
          spatial_eligibility: string
          state: string | null
          street: string | null
          territory_capture_tier: string
          territory_distance_miles: number | null
          territory_evaluated_at: string | null
          territory_id: string | null
          territory_rule_result: string
          updated_at: string
          year_built: number | null
        }
        ComputedFields: never
        Insert: {
          bin?: string | null
          block?: string | null
          building_sf?: number | null
          city?: string | null
          country?: string | null
          created_at?: string
          geometry?: Json | null
          geometry_source?: string | null
          geometry_type?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          lot?: string | null
          lot_acres?: number | null
          normalized_address: string
          parcel_apn?: string | null
          postal_code?: string | null
          property_type?: string | null
          source_address?: string | null
          source_confidence?: string
          spatial_eligibility?: string
          state?: string | null
          street?: string | null
          territory_capture_tier?: string
          territory_distance_miles?: number | null
          territory_evaluated_at?: string | null
          territory_id?: string | null
          territory_rule_result?: string
          updated_at?: string
          year_built?: number | null
        }
        Update: {
          bin?: string | null
          block?: string | null
          building_sf?: number | null
          city?: string | null
          country?: string | null
          created_at?: string
          geometry?: Json | null
          geometry_source?: string | null
          geometry_type?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          lot?: string | null
          lot_acres?: number | null
          normalized_address?: string
          parcel_apn?: string | null
          postal_code?: string | null
          property_type?: string | null
          source_address?: string | null
          source_confidence?: string
          spatial_eligibility?: string
          state?: string | null
          street?: string | null
          territory_capture_tier?: string
          territory_distance_miles?: number | null
          territory_evaluated_at?: string | null
          territory_id?: string | null
          territory_rule_result?: string
          updated_at?: string
          year_built?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_properties_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "service_territories"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_signal_links: {
        Row: {
          confidence: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          link_method: string
          match_basis: string | null
          relationship: string
          signal_id: string
          source: string | null
          source_record: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          link_method?: string
          match_basis?: string | null
          relationship: string
          signal_id: string
          source?: string | null
          source_record?: string | null
        }
        Update: {
          confidence?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          link_method?: string
          match_basis?: string | null
          relationship?: string
          signal_id?: string
          source?: string | null
          source_record?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_signal_links_signal_id_fkey"
            columns: ["signal_id"]
            isOneToOne: false
            referencedRelation: "intel_signal_freshness"
            referencedColumns: ["signal_id"]
          },
          {
            foreignKeyName: "intel_signal_links_signal_id_fkey"
            columns: ["signal_id"]
            isOneToOne: false
            referencedRelation: "opportunity_signals"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_tokens: {
        Row: {
          created_at: string
          name: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          token: string
        }
        Update: {
          created_at?: string
          name?: string
          token?: string
        }
        Relationships: []
      }
      invoice_records: {
        Row: {
          address: string | null
          client_name: string | null
          company_name: string | null
          created_at: string
          email: string | null
          id: string
          invoice_date: string | null
          invoice_number: string | null
          line_items: NonNullable<Json>
          phone: string | null
          project_id: string | null
          status: string
          subtotal: number | null
          tax: number | null
          total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          client_name?: string | null
          company_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          line_items?: NonNullable<Json>
          phone?: string | null
          project_id?: string | null
          status?: string
          subtotal?: number | null
          tax?: number | null
          total?: number | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          client_name?: string | null
          company_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          line_items?: NonNullable<Json>
          phone?: string | null
          project_id?: string | null
          status?: string
          subtotal?: number | null
          tax?: number | null
          total?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_records_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      issues: {
        Row: {
          created_at: string
          detail: string | null
          id: string
          lead_id: string | null
          project_id: string | null
          severity: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          id?: string
          lead_id?: string | null
          project_id?: string | null
          severity?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          id?: string
          lead_id?: string | null
          project_id?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "issues_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_sources: {
        Row: {
          active: boolean
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          name: string
          slug: string
        }
        Update: {
          active?: boolean
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          action_deadline: string | null
          action_package_id: string | null
          action_package_outdated: boolean
          action_timing: string | null
          actionability: string | null
          actionability_reasons: string[]
          address: string | null
          answers: NonNullable<Json>
          call_status: string | null
          campaign: string | null
          campaign_id: string | null
          campaign_slug: string | null
          city: string | null
          client_name: string | null
          company_name: string | null
          contact_captured_at: string
          country: string | null
          created_at: string
          cross_sell: string[]
          deliverables: string[]
          draft_status: string | null
          email: string | null
          estimate_breakdown: NonNullable<Json>
          estimate_high: number | null
          estimate_low: number | null
          existing_client: boolean
          existing_formats: string[]
          funnel_stage: string
          funnel_updated_at: string | null
          has_existing_data: string | null
          id: string
          internal_bim_cost: number | null
          internal_gross_margin: number | null
          internal_processing_hours: number | null
          internal_travel_cost: number | null
          is_test: boolean
          landing_page: string | null
          landing_variant: string | null
          last_activity_at: string
          lead_source: string | null
          location_review_required: boolean
          lost_reason: string | null
          next_action: string | null
          next_action_reason: string | null
          notes: string | null
          phone: string | null
          pricing_calculated: number | null
          pricing_formula: string | null
          pricing_geo_minimum: number | null
          pricing_mode: string | null
          pricing_processing: number | null
          pricing_production: number | null
          pricing_review_flags: string[]
          pricing_status: string | null
          priority: string | null
          priority_reasons: string[]
          priority_score: number | null
          project_type: string | null
          proposal_state: string | null
          recommendation_reasons: string[]
          recommended_deliverables: string[]
          recommended_equipment: string | null
          recommended_method: string | null
          reference: string
          referrer: string | null
          service_interest: string | null
          session_id: string | null
          size_unit: string | null
          size_unknown: boolean
          size_value: number | null
          state: string | null
          status: string
          status_changed_at: string
          target_date: string | null
          timeline: string | null
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          won_revenue: number | null
        }
        ComputedFields: never
        Insert: {
          action_deadline?: string | null
          action_package_id?: string | null
          action_package_outdated?: boolean
          action_timing?: string | null
          actionability?: string | null
          actionability_reasons?: string[]
          address?: string | null
          answers?: NonNullable<Json>
          call_status?: string | null
          campaign?: string | null
          campaign_id?: string | null
          campaign_slug?: string | null
          city?: string | null
          client_name?: string | null
          company_name?: string | null
          contact_captured_at?: string
          country?: string | null
          created_at?: string
          cross_sell?: string[]
          deliverables?: string[]
          draft_status?: string | null
          email?: string | null
          estimate_breakdown?: NonNullable<Json>
          estimate_high?: number | null
          estimate_low?: number | null
          existing_client?: boolean
          existing_formats?: string[]
          funnel_stage?: string
          funnel_updated_at?: string | null
          has_existing_data?: string | null
          id?: string
          internal_bim_cost?: number | null
          internal_gross_margin?: number | null
          internal_processing_hours?: number | null
          internal_travel_cost?: number | null
          is_test?: boolean
          landing_page?: string | null
          landing_variant?: string | null
          last_activity_at?: string
          lead_source?: string | null
          location_review_required?: boolean
          lost_reason?: string | null
          next_action?: string | null
          next_action_reason?: string | null
          notes?: string | null
          phone?: string | null
          pricing_calculated?: number | null
          pricing_formula?: string | null
          pricing_geo_minimum?: number | null
          pricing_mode?: string | null
          pricing_processing?: number | null
          pricing_production?: number | null
          pricing_review_flags?: string[]
          pricing_status?: string | null
          priority?: string | null
          priority_reasons?: string[]
          priority_score?: number | null
          project_type?: string | null
          proposal_state?: string | null
          recommendation_reasons?: string[]
          recommended_deliverables?: string[]
          recommended_equipment?: string | null
          recommended_method?: string | null
          reference?: string
          referrer?: string | null
          service_interest?: string | null
          session_id?: string | null
          size_unit?: string | null
          size_unknown?: boolean
          size_value?: number | null
          state?: string | null
          status?: string
          status_changed_at?: string
          target_date?: string | null
          timeline?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          won_revenue?: number | null
        }
        Update: {
          action_deadline?: string | null
          action_package_id?: string | null
          action_package_outdated?: boolean
          action_timing?: string | null
          actionability?: string | null
          actionability_reasons?: string[]
          address?: string | null
          answers?: NonNullable<Json>
          call_status?: string | null
          campaign?: string | null
          campaign_id?: string | null
          campaign_slug?: string | null
          city?: string | null
          client_name?: string | null
          company_name?: string | null
          contact_captured_at?: string
          country?: string | null
          created_at?: string
          cross_sell?: string[]
          deliverables?: string[]
          draft_status?: string | null
          email?: string | null
          estimate_breakdown?: NonNullable<Json>
          estimate_high?: number | null
          estimate_low?: number | null
          existing_client?: boolean
          existing_formats?: string[]
          funnel_stage?: string
          funnel_updated_at?: string | null
          has_existing_data?: string | null
          id?: string
          internal_bim_cost?: number | null
          internal_gross_margin?: number | null
          internal_processing_hours?: number | null
          internal_travel_cost?: number | null
          is_test?: boolean
          landing_page?: string | null
          landing_variant?: string | null
          last_activity_at?: string
          lead_source?: string | null
          location_review_required?: boolean
          lost_reason?: string | null
          next_action?: string | null
          next_action_reason?: string | null
          notes?: string | null
          phone?: string | null
          pricing_calculated?: number | null
          pricing_formula?: string | null
          pricing_geo_minimum?: number | null
          pricing_mode?: string | null
          pricing_processing?: number | null
          pricing_production?: number | null
          pricing_review_flags?: string[]
          pricing_status?: string | null
          priority?: string | null
          priority_reasons?: string[]
          priority_score?: number | null
          project_type?: string | null
          proposal_state?: string | null
          recommendation_reasons?: string[]
          recommended_deliverables?: string[]
          recommended_equipment?: string | null
          recommended_method?: string | null
          reference?: string
          referrer?: string | null
          service_interest?: string | null
          session_id?: string | null
          size_unit?: string | null
          size_unknown?: boolean
          size_value?: number | null
          state?: string | null
          status?: string
          status_changed_at?: string
          target_date?: string | null
          timeline?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          won_revenue?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_action_package_id_fkey"
            columns: ["action_package_id"]
            isOneToOne: false
            referencedRelation: "action_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_templates: {
        Row: {
          body: string
          created_at: string
          id: string
          is_active: boolean
          locked: boolean
          name: string
          version: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          name: string
          version: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_active?: boolean
          locked?: boolean
          name?: string
          version?: string
        }
        Relationships: []
      }
      opportunities: {
        Row: {
          acres: number | null
          action_deadline: string | null
          action_package_id: string | null
          action_package_outdated: boolean
          action_timing: string | null
          actionability: string | null
          actionability_reasons: string[]
          address: string | null
          archive_date: string | null
          archived_at: string | null
          attachments: NonNullable<Json>
          award: Json | null
          campaign_slug: string | null
          city: string | null
          company: string | null
          company_id: string | null
          confidence: string | null
          contact_approved_at: string | null
          contact_candidate_id: string | null
          contact_confidence: string | null
          contact_name: string | null
          contact_role_match: string | null
          contact_source: string | null
          contact_title: string | null
          country: string | null
          coverage_market: string | null
          coverage_status: string | null
          created_at: string
          dedupe_key: string | null
          detail: string | null
          detected_project_type: string | null
          draft_status: string | null
          eligibility_review: boolean
          email: string | null
          estimated_value: number | null
          excluded_scope: string | null
          existing_client: boolean
          funnel_stage: string
          funnel_updated_at: string | null
          id: string
          intel_company_id: string | null
          intel_project_id: string | null
          intel_property_id: string | null
          is_demo: boolean
          kind: string
          last_activity_at: string
          lead_id: string | null
          lost_reason: string | null
          manual_research_at: string | null
          manual_research_by: string | null
          naics_codes: string[]
          next_action: string | null
          next_action_reason: string | null
          notes: string | null
          notice_id: string | null
          notice_type: string | null
          office: string | null
          organization_type: string | null
          outreach_approved_at: string | null
          outreach_approved_by: string | null
          outreach_body: string | null
          outreach_landing_page: string | null
          outreach_send_error: string | null
          outreach_send_id: string | null
          outreach_sent_at: string | null
          outreach_status: string
          outreach_subject: string | null
          outreach_url: string | null
          participants_backfilled_at: string | null
          permit_applied_date: string | null
          permit_category: string | null
          permit_filed_date: string | null
          permit_issued_date: string | null
          permit_last_update: string | null
          permit_number: string | null
          permit_relevance: string | null
          permit_status: string | null
          permit_type: string | null
          permit_valuation: number | null
          phone: string | null
          potential_value_basis: string | null
          potential_value_high: number | null
          potential_value_low: number | null
          pre_archive_status: string | null
          pricing_mode: string | null
          pricing_status: string | null
          priority: string | null
          priority_reasons: string[]
          priority_score: number | null
          promoted_at: string | null
          promoted_lead_id: string | null
          property_name: string | null
          proposal_state: string | null
          psc_code: string | null
          qualification_pending: boolean
          recommended_equipment: string | null
          recommended_service: string | null
          recommended_services: string[]
          relevance: string | null
          relevance_reasons: string[]
          response_deadline: string | null
          service_delivery_type: string | null
          set_aside: string | null
          set_aside_code: string | null
          signal_count: number
          solicitation_number: string | null
          source: string | null
          source_agency: string | null
          source_dataset: string | null
          source_market: string | null
          source_record_id: string | null
          source_retrieved_at: string | null
          source_url: string | null
          square_feet: number | null
          stage: string
          state: string | null
          status_change_batch_id: string | null
          status_change_reason: string | null
          status_change_source: string | null
          title: string
          trigger: string | null
          trigger_date: string | null
          trigger_slug: string | null
          updated_at: string
          utm_content: string | null
          website: string | null
          won_revenue: number | null
        }
        ComputedFields: never
        Insert: {
          acres?: number | null
          action_deadline?: string | null
          action_package_id?: string | null
          action_package_outdated?: boolean
          action_timing?: string | null
          actionability?: string | null
          actionability_reasons?: string[]
          address?: string | null
          archive_date?: string | null
          archived_at?: string | null
          attachments?: NonNullable<Json>
          award?: Json | null
          campaign_slug?: string | null
          city?: string | null
          company?: string | null
          company_id?: string | null
          confidence?: string | null
          contact_approved_at?: string | null
          contact_candidate_id?: string | null
          contact_confidence?: string | null
          contact_name?: string | null
          contact_role_match?: string | null
          contact_source?: string | null
          contact_title?: string | null
          country?: string | null
          coverage_market?: string | null
          coverage_status?: string | null
          created_at?: string
          dedupe_key?: string | null
          detail?: string | null
          detected_project_type?: string | null
          draft_status?: string | null
          eligibility_review?: boolean
          email?: string | null
          estimated_value?: number | null
          excluded_scope?: string | null
          existing_client?: boolean
          funnel_stage?: string
          funnel_updated_at?: string | null
          id?: string
          intel_company_id?: string | null
          intel_project_id?: string | null
          intel_property_id?: string | null
          is_demo?: boolean
          kind?: string
          last_activity_at?: string
          lead_id?: string | null
          lost_reason?: string | null
          manual_research_at?: string | null
          manual_research_by?: string | null
          naics_codes?: string[]
          next_action?: string | null
          next_action_reason?: string | null
          notes?: string | null
          notice_id?: string | null
          notice_type?: string | null
          office?: string | null
          organization_type?: string | null
          outreach_approved_at?: string | null
          outreach_approved_by?: string | null
          outreach_body?: string | null
          outreach_landing_page?: string | null
          outreach_send_error?: string | null
          outreach_send_id?: string | null
          outreach_sent_at?: string | null
          outreach_status?: string
          outreach_subject?: string | null
          outreach_url?: string | null
          participants_backfilled_at?: string | null
          permit_applied_date?: string | null
          permit_category?: string | null
          permit_filed_date?: string | null
          permit_issued_date?: string | null
          permit_last_update?: string | null
          permit_number?: string | null
          permit_relevance?: string | null
          permit_status?: string | null
          permit_type?: string | null
          permit_valuation?: number | null
          phone?: string | null
          potential_value_basis?: string | null
          potential_value_high?: number | null
          potential_value_low?: number | null
          pre_archive_status?: string | null
          pricing_mode?: string | null
          pricing_status?: string | null
          priority?: string | null
          priority_reasons?: string[]
          priority_score?: number | null
          promoted_at?: string | null
          promoted_lead_id?: string | null
          property_name?: string | null
          proposal_state?: string | null
          psc_code?: string | null
          qualification_pending?: boolean
          recommended_equipment?: string | null
          recommended_service?: string | null
          recommended_services?: string[]
          relevance?: string | null
          relevance_reasons?: string[]
          response_deadline?: string | null
          service_delivery_type?: string | null
          set_aside?: string | null
          set_aside_code?: string | null
          signal_count?: number
          solicitation_number?: string | null
          source?: string | null
          source_agency?: string | null
          source_dataset?: string | null
          source_market?: string | null
          source_record_id?: string | null
          source_retrieved_at?: string | null
          source_url?: string | null
          square_feet?: number | null
          stage?: string
          state?: string | null
          status_change_batch_id?: string | null
          status_change_reason?: string | null
          status_change_source?: string | null
          title: string
          trigger?: string | null
          trigger_date?: string | null
          trigger_slug?: string | null
          updated_at?: string
          utm_content?: string | null
          website?: string | null
          won_revenue?: number | null
        }
        Update: {
          acres?: number | null
          action_deadline?: string | null
          action_package_id?: string | null
          action_package_outdated?: boolean
          action_timing?: string | null
          actionability?: string | null
          actionability_reasons?: string[]
          address?: string | null
          archive_date?: string | null
          archived_at?: string | null
          attachments?: NonNullable<Json>
          award?: Json | null
          campaign_slug?: string | null
          city?: string | null
          company?: string | null
          company_id?: string | null
          confidence?: string | null
          contact_approved_at?: string | null
          contact_candidate_id?: string | null
          contact_confidence?: string | null
          contact_name?: string | null
          contact_role_match?: string | null
          contact_source?: string | null
          contact_title?: string | null
          country?: string | null
          coverage_market?: string | null
          coverage_status?: string | null
          created_at?: string
          dedupe_key?: string | null
          detail?: string | null
          detected_project_type?: string | null
          draft_status?: string | null
          eligibility_review?: boolean
          email?: string | null
          estimated_value?: number | null
          excluded_scope?: string | null
          existing_client?: boolean
          funnel_stage?: string
          funnel_updated_at?: string | null
          id?: string
          intel_company_id?: string | null
          intel_project_id?: string | null
          intel_property_id?: string | null
          is_demo?: boolean
          kind?: string
          last_activity_at?: string
          lead_id?: string | null
          lost_reason?: string | null
          manual_research_at?: string | null
          manual_research_by?: string | null
          naics_codes?: string[]
          next_action?: string | null
          next_action_reason?: string | null
          notes?: string | null
          notice_id?: string | null
          notice_type?: string | null
          office?: string | null
          organization_type?: string | null
          outreach_approved_at?: string | null
          outreach_approved_by?: string | null
          outreach_body?: string | null
          outreach_landing_page?: string | null
          outreach_send_error?: string | null
          outreach_send_id?: string | null
          outreach_sent_at?: string | null
          outreach_status?: string
          outreach_subject?: string | null
          outreach_url?: string | null
          participants_backfilled_at?: string | null
          permit_applied_date?: string | null
          permit_category?: string | null
          permit_filed_date?: string | null
          permit_issued_date?: string | null
          permit_last_update?: string | null
          permit_number?: string | null
          permit_relevance?: string | null
          permit_status?: string | null
          permit_type?: string | null
          permit_valuation?: number | null
          phone?: string | null
          potential_value_basis?: string | null
          potential_value_high?: number | null
          potential_value_low?: number | null
          pre_archive_status?: string | null
          pricing_mode?: string | null
          pricing_status?: string | null
          priority?: string | null
          priority_reasons?: string[]
          priority_score?: number | null
          promoted_at?: string | null
          promoted_lead_id?: string | null
          property_name?: string | null
          proposal_state?: string | null
          psc_code?: string | null
          qualification_pending?: boolean
          recommended_equipment?: string | null
          recommended_service?: string | null
          recommended_services?: string[]
          relevance?: string | null
          relevance_reasons?: string[]
          response_deadline?: string | null
          service_delivery_type?: string | null
          set_aside?: string | null
          set_aside_code?: string | null
          signal_count?: number
          solicitation_number?: string | null
          source?: string | null
          source_agency?: string | null
          source_dataset?: string | null
          source_market?: string | null
          source_record_id?: string | null
          source_retrieved_at?: string | null
          source_url?: string | null
          square_feet?: number | null
          stage?: string
          state?: string | null
          status_change_batch_id?: string | null
          status_change_reason?: string | null
          status_change_source?: string | null
          title?: string
          trigger?: string | null
          trigger_date?: string | null
          trigger_slug?: string | null
          updated_at?: string
          utm_content?: string | null
          website?: string | null
          won_revenue?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_action_package_id_fkey"
            columns: ["action_package_id"]
            isOneToOne: false
            referencedRelation: "action_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_intel_company_id_fkey"
            columns: ["intel_company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_intel_company_id_fkey"
            columns: ["intel_company_id"]
            isOneToOne: false
            referencedRelation: "intel_company_metrics"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "opportunities_intel_project_id_fkey"
            columns: ["intel_project_id"]
            isOneToOne: false
            referencedRelation: "intel_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_intel_property_id_fkey"
            columns: ["intel_property_id"]
            isOneToOne: false
            referencedRelation: "intel_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_promoted_lead_id_fkey"
            columns: ["promoted_lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_outcomes: {
        Row: {
          attribution: NonNullable<Json>
          created_at: string
          id: string
          is_test: boolean
          lead_id: string | null
          lost_reason: string | null
          notes: string | null
          occurred_at: string
          opportunity_id: string | null
          recorded_by: string | null
          revenue: number | null
          stage: string
        }
        ComputedFields: never
        Insert: {
          attribution?: NonNullable<Json>
          created_at?: string
          id?: string
          is_test?: boolean
          lead_id?: string | null
          lost_reason?: string | null
          notes?: string | null
          occurred_at?: string
          opportunity_id?: string | null
          recorded_by?: string | null
          revenue?: number | null
          stage: string
        }
        Update: {
          attribution?: NonNullable<Json>
          created_at?: string
          id?: string
          is_test?: boolean
          lead_id?: string | null
          lost_reason?: string | null
          notes?: string | null
          occurred_at?: string
          opportunity_id?: string | null
          recorded_by?: string | null
          revenue?: number | null
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_outcomes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_outcomes_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_participants: {
        Row: {
          confidence: string
          created_at: string
          id: string
          license: string | null
          name: string
          normalized_name: string
          observed_at: string | null
          opportunity_id: string | null
          phone: string | null
          role: string
          source: string | null
          source_field: string | null
          source_record: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: string
          created_at?: string
          id?: string
          license?: string | null
          name: string
          normalized_name: string
          observed_at?: string | null
          opportunity_id?: string | null
          phone?: string | null
          role: string
          source?: string | null
          source_field?: string | null
          source_record?: string | null
        }
        Update: {
          confidence?: string
          created_at?: string
          id?: string
          license?: string | null
          name?: string
          normalized_name?: string
          observed_at?: string | null
          opportunity_id?: string | null
          phone?: string | null
          role?: string
          source?: string | null
          source_field?: string | null
          source_record?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_participants_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_signals: {
        Row: {
          created_at: string
          detected_at: string
          id: string
          intent_strength: string | null
          is_demo: boolean
          metadata: NonNullable<Json>
          notice_type: string | null
          opportunity_id: string
          permit_status: string | null
          permit_valuation: number | null
          relevance: string | null
          response_deadline: string | null
          retrieved_at: string | null
          signal_date: string | null
          signal_type: string | null
          source: string
          source_agency: string | null
          source_dataset: string | null
          source_record_id: string | null
          source_url: string | null
          summary: string | null
          trigger: string | null
          trigger_date: string | null
          trigger_slug: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detected_at?: string
          id?: string
          intent_strength?: string | null
          is_demo?: boolean
          metadata?: NonNullable<Json>
          notice_type?: string | null
          opportunity_id: string
          permit_status?: string | null
          permit_valuation?: number | null
          relevance?: string | null
          response_deadline?: string | null
          retrieved_at?: string | null
          signal_date?: string | null
          signal_type?: string | null
          source: string
          source_agency?: string | null
          source_dataset?: string | null
          source_record_id?: string | null
          source_url?: string | null
          summary?: string | null
          trigger?: string | null
          trigger_date?: string | null
          trigger_slug?: string | null
        }
        Update: {
          created_at?: string
          detected_at?: string
          id?: string
          intent_strength?: string | null
          is_demo?: boolean
          metadata?: NonNullable<Json>
          notice_type?: string | null
          opportunity_id?: string
          permit_status?: string | null
          permit_valuation?: number | null
          relevance?: string | null
          response_deadline?: string | null
          retrieved_at?: string | null
          signal_date?: string | null
          signal_type?: string | null
          source?: string
          source_agency?: string | null
          source_dataset?: string | null
          source_record_id?: string | null
          source_url?: string | null
          summary?: string | null
          trigger?: string | null
          trigger_date?: string | null
          trigger_slug?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_signals_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_sources: {
        Row: {
          access_limits: string | null
          adapter: string | null
          agency: string | null
          category: string
          config: NonNullable<Json>
          created_at: string
          cursor_field: string | null
          data_quality: NonNullable<Json>
          dataset: string | null
          endpoint: string | null
          field_availability: NonNullable<Json>
          historical_depth: string | null
          id: string
          last_cursor: string | null
          last_run_at: string | null
          last_run_summary: NonNullable<Json>
          market: string | null
          name: string
          notes: string | null
          provider_kind: string
          record_url_template: string | null
          requires_paid_plan: boolean
          slug: string
          status: string
          update_frequency: string | null
        }
        ComputedFields: never
        Insert: {
          access_limits?: string | null
          adapter?: string | null
          agency?: string | null
          category: string
          config?: NonNullable<Json>
          created_at?: string
          cursor_field?: string | null
          data_quality?: NonNullable<Json>
          dataset?: string | null
          endpoint?: string | null
          field_availability?: NonNullable<Json>
          historical_depth?: string | null
          id?: string
          last_cursor?: string | null
          last_run_at?: string | null
          last_run_summary?: NonNullable<Json>
          market?: string | null
          name: string
          notes?: string | null
          provider_kind: string
          record_url_template?: string | null
          requires_paid_plan?: boolean
          slug: string
          status?: string
          update_frequency?: string | null
        }
        Update: {
          access_limits?: string | null
          adapter?: string | null
          agency?: string | null
          category?: string
          config?: NonNullable<Json>
          created_at?: string
          cursor_field?: string | null
          data_quality?: NonNullable<Json>
          dataset?: string | null
          endpoint?: string | null
          field_availability?: NonNullable<Json>
          historical_depth?: string | null
          id?: string
          last_cursor?: string | null
          last_run_at?: string | null
          last_run_summary?: NonNullable<Json>
          market?: string | null
          name?: string
          notes?: string | null
          provider_kind?: string
          record_url_template?: string | null
          requires_paid_plan?: boolean
          slug?: string
          status?: string
          update_frequency?: string | null
        }
        Relationships: []
      }
      opportunity_status_history: {
        Row: {
          batch_id: string | null
          change_source: string
          changed_at: string
          changed_by: string | null
          id: string
          new_status: string | null
          opportunity_id: string
          previous_status: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          change_source: string
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_status?: string | null
          opportunity_id: string
          previous_status?: string | null
          reason?: string | null
        }
        Update: {
          batch_id?: string | null
          change_source?: string
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_status?: string | null
          opportunity_id?: string
          previous_status?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_status_history_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_drafts: {
        Row: {
          action_package_id: string | null
          action_package_version: number | null
          approved_at: string | null
          approved_by: string | null
          body: string
          contains_pricing: boolean
          created_at: string
          edited_by_c4: boolean
          evidence_snapshot: NonNullable<Json>
          generated_at: string
          generator: string
          id: string
          is_current: boolean
          is_test: boolean
          lead_id: string | null
          opportunity_id: string | null
          pricing_snapshot: NonNullable<Json>
          recipient_contact_id: string | null
          recipient_email: string | null
          recipient_name: string | null
          recipient_role: string | null
          status: string
          subject: string
          template_family: string
          template_version: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          action_package_id?: string | null
          action_package_version?: number | null
          approved_at?: string | null
          approved_by?: string | null
          body: string
          contains_pricing?: boolean
          created_at?: string
          edited_by_c4?: boolean
          evidence_snapshot?: NonNullable<Json>
          generated_at?: string
          generator?: string
          id?: string
          is_current?: boolean
          is_test?: boolean
          lead_id?: string | null
          opportunity_id?: string | null
          pricing_snapshot?: NonNullable<Json>
          recipient_contact_id?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          recipient_role?: string | null
          status?: string
          subject: string
          template_family: string
          template_version: string
          updated_at?: string
          version?: number
        }
        Update: {
          action_package_id?: string | null
          action_package_version?: number | null
          approved_at?: string | null
          approved_by?: string | null
          body?: string
          contains_pricing?: boolean
          created_at?: string
          edited_by_c4?: boolean
          evidence_snapshot?: NonNullable<Json>
          generated_at?: string
          generator?: string
          id?: string
          is_current?: boolean
          is_test?: boolean
          lead_id?: string | null
          opportunity_id?: string | null
          pricing_snapshot?: NonNullable<Json>
          recipient_contact_id?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          recipient_role?: string | null
          status?: string
          subject?: string
          template_family?: string
          template_version?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "outreach_drafts_action_package_id_fkey"
            columns: ["action_package_id"]
            isOneToOne: false
            referencedRelation: "action_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_drafts_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_drafts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_drafts_recipient_contact_id_fkey"
            columns: ["recipient_contact_id"]
            isOneToOne: false
            referencedRelation: "intel_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      permit_sync_runs: {
        Row: {
          agency: string | null
          created: number
          dataset: string | null
          dry_run: boolean
          enriched: number
          error: string | null
          finished_at: string | null
          high: number
          id: string
          low: number
          market: string | null
          medium: number
          not_relevant: number
          quality: NonNullable<Json>
          records_examined: number
          relevant: number
          source_slug: string
          started_at: string
          window_days: number | null
        }
        ComputedFields: never
        Insert: {
          agency?: string | null
          created?: number
          dataset?: string | null
          dry_run?: boolean
          enriched?: number
          error?: string | null
          finished_at?: string | null
          high?: number
          id?: string
          low?: number
          market?: string | null
          medium?: number
          not_relevant?: number
          quality?: NonNullable<Json>
          records_examined?: number
          relevant?: number
          source_slug: string
          started_at?: string
          window_days?: number | null
        }
        Update: {
          agency?: string | null
          created?: number
          dataset?: string | null
          dry_run?: boolean
          enriched?: number
          error?: string | null
          finished_at?: string | null
          high?: number
          id?: string
          low?: number
          market?: string | null
          medium?: number
          not_relevant?: number
          quality?: NonNullable<Json>
          records_examined?: number
          relevant?: number
          source_slug?: string
          started_at?: string
          window_days?: number | null
        }
        Relationships: []
      }
      pricing_rules: {
        Row: {
          active: boolean
          amount: number
          id: string
          internal_only: boolean
          key: string
          label: string
          notes: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount: number
          id?: string
          internal_only?: boolean
          key: string
          label: string
          notes?: string | null
          unit: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount?: number
          id?: string
          internal_only?: boolean
          key?: string
          label?: string
          notes?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_requirements: {
        Row: {
          created_at: string
          discipline: string | null
          exclusions: string[]
          id: string
          inclusions: string[]
          lead_id: string | null
          lod: string | null
          notes: string | null
          project_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discipline?: string | null
          exclusions?: string[]
          id?: string
          inclusions?: string[]
          lead_id?: string | null
          lod?: string | null
          notes?: string | null
          project_id?: string | null
        }
        Update: {
          created_at?: string
          discipline?: string | null
          exclusions?: string[]
          id?: string
          inclusions?: string[]
          lead_id?: string | null
          lod?: string | null
          notes?: string | null
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_requirements_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_requirements_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          client_id: string | null
          contract_value: number | null
          created_at: string
          drive_folder_created: boolean
          drive_folder_url: string | null
          id: string
          lead_id: string | null
          name: string
          percent_complete: number | null
          project_number: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          contract_value?: number | null
          created_at?: string
          drive_folder_created?: boolean
          drive_folder_url?: string | null
          id?: string
          lead_id?: string | null
          name: string
          percent_complete?: number | null
          project_number?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          contract_value?: number | null
          created_at?: string
          drive_folder_created?: boolean
          drive_folder_url?: string | null
          id?: string
          lead_id?: string | null
          name?: string
          percent_complete?: number | null
          project_number?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      proposal_records: {
        Row: {
          assumptions: NonNullable<Json>
          created_at: string
          exclusions: NonNullable<Json>
          id: string
          lead_id: string | null
          legal_template_id: string | null
          notes: NonNullable<Json>
          prepared_for: string | null
          pricing_lines: NonNullable<Json>
          project_id: string | null
          proposal_date: string | null
          proposal_number: string | null
          reference: string | null
          scope_blocks: NonNullable<Json>
          status: string
          subtotal: number | null
          tax: number | null
          total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assumptions?: NonNullable<Json>
          created_at?: string
          exclusions?: NonNullable<Json>
          id?: string
          lead_id?: string | null
          legal_template_id?: string | null
          notes?: NonNullable<Json>
          prepared_for?: string | null
          pricing_lines?: NonNullable<Json>
          project_id?: string | null
          proposal_date?: string | null
          proposal_number?: string | null
          reference?: string | null
          scope_blocks?: NonNullable<Json>
          status?: string
          subtotal?: number | null
          tax?: number | null
          total?: number | null
          updated_at?: string
        }
        Update: {
          assumptions?: NonNullable<Json>
          created_at?: string
          exclusions?: NonNullable<Json>
          id?: string
          lead_id?: string | null
          legal_template_id?: string | null
          notes?: NonNullable<Json>
          prepared_for?: string | null
          pricing_lines?: NonNullable<Json>
          project_id?: string | null
          proposal_date?: string | null
          proposal_number?: string | null
          reference?: string | null
          scope_blocks?: NonNullable<Json>
          status?: string
          subtotal?: number | null
          tax?: number | null
          total?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposal_records_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposal_records_legal_template_id_fkey"
            columns: ["legal_template_id"]
            isOneToOne: false
            referencedRelation: "legal_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposal_records_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      public_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      quotes: {
        Row: {
          created_at: string
          id: string
          lead_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lead_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          total?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          total?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      recovery_sync_runs: {
        Row: {
          adapter: string
          completed_at: string | null
          created_at: string
          dry_run: boolean
          errors: NonNullable<Json>
          id: string
          records_created: number
          records_fetched: number
          records_skipped: number
          records_updated: number
          request_count: number
          started_at: string
          status: string
          window_days: number | null
        }
        ComputedFields: never
        Insert: {
          adapter: string
          completed_at?: string | null
          created_at?: string
          dry_run?: boolean
          errors?: NonNullable<Json>
          id?: string
          records_created?: number
          records_fetched?: number
          records_skipped?: number
          records_updated?: number
          request_count?: number
          started_at?: string
          status?: string
          window_days?: number | null
        }
        Update: {
          adapter?: string
          completed_at?: string | null
          created_at?: string
          dry_run?: boolean
          errors?: NonNullable<Json>
          id?: string
          records_created?: number
          records_fetched?: number
          records_skipped?: number
          records_updated?: number
          request_count?: number
          started_at?: string
          status?: string
          window_days?: number | null
        }
        Relationships: []
      }
      service_territories: {
        Row: {
          active: boolean
          base_city: string | null
          capture_tier: string
          center_latitude: number
          center_longitude: number
          created_at: string
          id: string
          market: string | null
          name: string
          notes: string | null
          radius_miles: number
          technician: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          base_city?: string | null
          capture_tier?: string
          center_latitude: number
          center_longitude: number
          created_at?: string
          id?: string
          market?: string | null
          name: string
          notes?: string | null
          radius_miles?: number
          technician?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          base_city?: string | null
          capture_tier?: string
          center_latitude?: number
          center_longitude?: number
          created_at?: string
          id?: string
          market?: string | null
          name?: string
          notes?: string | null
          radius_miles?: number
          technician?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      service_types: {
        Row: {
          active: boolean
          category: string | null
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          category?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      intel_company_metrics: {
        Row: {
          canonical_name: string | null
          company_id: string | null
          company_type: string | null
          direct_signals: number | null
          known_construction_value_total: number | null
          likely_services: string[] | null
          markets: number | null
          most_recent_signal_date: string | null
          project_types: string[] | null
          projects_last_30: number | null
          projects_last_90: number | null
          projects_lifetime: number | null
          states: string[] | null
          strong_signals: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      intel_signal_freshness: {
        Row: {
          age_days: number | null
          effective_date: string | null
          freshness_bucket: string | null
          intent_strength: string | null
          opportunity_id: string | null
          signal_id: string | null
          signal_type: string | null
        }
        ComputedFields: never
        Insert: {
          age_days?: never
          effective_date?: never
          freshness_bucket?: never
          intent_strength?: string | null
          opportunity_id?: string | null
          signal_id?: string | null
          signal_type?: string | null
        }
        Update: {
          age_days?: never
          effective_date?: never
          freshness_bucket?: never
          intent_strength?: string | null
          opportunity_id?: string | null
          signal_id?: string | null
          signal_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_signals_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      acquire_contact_queue_lease: {
        Args: { _holder: string; _ttl_seconds?: number }
        Returns: boolean
      }
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          contacts_added: number
          created_at: string
          email: string
          last_sign_in_at: string
          roles: string[]
          user_id: string
        }[]
      }
      admin_revoke_all: { Args: { _user_id: string }; Returns: undefined }
      admin_set_role: {
        Args: {
          _grant: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      attach_opportunity_contact: {
        Args: { _candidate_id: string }
        Returns: boolean
      }
      c4_scan_decision: { Args: { scope: string }; Returns: string }
      expire_stale_leads: { Args: Record<PropertyKey, never>; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      intel_norm: { Args: { t: string }; Returns: string }
      intel_norm_company: { Args: { t: string }; Returns: string }
      opportunity_filter_options: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      opportunity_has_email: { Args: { address: string }; Returns: boolean }
      performance_report: {
        Args: { _include_test?: boolean }
        Returns: {
          actionable: number
          bucket: string
          contacted: number
          dimension: string
          lost: number
          opportunities: number
          proposals: number
          replied: number
          revenue: number
          won: number
        }[]
      }
      permit_intel_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      release_contact_queue_lease: {
        Args: { _holder: string }
        Returns: undefined
      }
      researcher_get: { Args: { _id: string }; Returns: Json }
      researcher_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          city: string
          company: string
          contact_name: string
          has_email: boolean
          id: string
          manual_research_at: string
          priority: string
          recommended_service: string
          state: string
          title: string
          trigger: string
        }[]
      }
      researcher_submit_contact: {
        Args: {
          _email: string
          _id: string
          _name: string
          _phone: string
          _source_url: string
          _title: string
        }
        Returns: undefined
      }
      run_auto_outreach: { Args: Record<PropertyKey, never>; Returns: number }
      run_contact_queue: { Args: Record<PropertyKey, never>; Returns: number }
      run_daily_acquisition: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      run_daily_digest: { Args: Record<PropertyKey, never>; Returns: number }
      territory_coverage: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          territory_capture_tier: string
          territory_id: string
          territory_rule_result: string
        }[]
      }
      verify_acquisition_cron_token: {
        Args: { _token: string }
        Returns: boolean
      }
      work_queue_counts: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "staff" | "researcher"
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
      app_role: ["admin", "staff", "researcher"],
    },
  },
} as const
