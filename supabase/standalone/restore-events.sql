-- Restore the event and recovery schema present in the old C4 production database.
-- Run on a standalone installation after historical migrations through 0034.
BEGIN;
SET LOCAL search_path=public,extensions;
ALTER TABLE public.intel_events ADD COLUMN "geometry" jsonb;
ALTER TABLE public.intel_events ADD COLUMN "geometry_hash" text;
ALTER TABLE public.intel_events ADD COLUMN "geometry_source_note" text;
ALTER TABLE public.intel_events ADD COLUMN "geometry_type" text;
ALTER TABLE public.intel_events ADD COLUMN "raw_payload" jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.intel_events ADD COLUMN "retrieved_at" timestamp with time zone;
ALTER TABLE public.intel_events ADD COLUMN "service_relevance" text[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE public.intel_events ADD COLUMN "service_relevance_reasons" text[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE public.intel_events ADD COLUMN "source_updated_at" timestamp with time zone;
ALTER TABLE public.intel_properties ADD COLUMN "bin" text;
ALTER TABLE public.intel_properties ADD COLUMN "block" text;
ALTER TABLE public.intel_properties ADD COLUMN "lot" text;
ALTER TABLE public.intel_properties ADD COLUMN "spatial_eligibility" text NOT NULL DEFAULT 'SPATIAL_MATCH_UNAVAILABLE'::text;
CREATE TABLE public.event_signals (
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "declaration_status" text,
  "detected_at" timestamp with time zone NOT NULL DEFAULT now(),
  "event_id" uuid NOT NULL,
  "event_type" text,
  "geometry" jsonb,
  "geometry_hash" text,
  "geometry_type" text,
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "intent_strength" text,
  "is_demo" boolean NOT NULL DEFAULT false,
  "magnitude" numeric,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "raw_payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "retrieved_at" timestamp with time zone,
  "service_relevance" text[] NOT NULL DEFAULT '{}'::text[],
  "service_relevance_reasons" text[] NOT NULL DEFAULT '{}'::text[],
  "severity" text,
  "signal_date" date,
  "signal_type" text,
  "source" text NOT NULL,
  "source_agency" text,
  "source_dataset" text,
  "source_record_id" text,
  "source_url" text,
  "summary" text,
  "trigger" text,
  "trigger_date" date,
  "trigger_slug" text,
  CONSTRAINT "event_signals_event_id_fkey" FOREIGN KEY (event_id) REFERENCES intel_events(id) ON DELETE CASCADE,
  CONSTRAINT "event_signals_pkey" PRIMARY KEY (id)
);
ALTER TABLE public.event_signals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_signals FROM anon,authenticated;
GRANT SELECT ON public.event_signals TO authenticated;
GRANT ALL ON public.event_signals TO service_role;
CREATE POLICY "Staff read event signals" ON public.event_signals FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));
CREATE TABLE public.event_signal_links (
  "confidence" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "entity_id" uuid NOT NULL,
  "entity_type" text NOT NULL,
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "link_method" text NOT NULL,
  "match_basis" text,
  "relationship" text NOT NULL,
  "signal_id" uuid NOT NULL,
  "source" text,
  "source_record" text,
  CONSTRAINT "event_signal_links_pkey" PRIMARY KEY (id),
  CONSTRAINT "event_signal_links_signal_id_fkey" FOREIGN KEY (signal_id) REFERENCES event_signals(id) ON DELETE CASCADE
);
ALTER TABLE public.event_signal_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_signal_links FROM anon,authenticated;
GRANT SELECT ON public.event_signal_links TO authenticated;
GRANT ALL ON public.event_signal_links TO service_role;
CREATE POLICY "Staff read event signal links" ON public.event_signal_links FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));
CREATE TABLE public.recovery_sync_runs (
  "adapter" text NOT NULL,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "dry_run" boolean NOT NULL DEFAULT false,
  "errors" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "records_created" integer NOT NULL DEFAULT 0,
  "records_fetched" integer NOT NULL DEFAULT 0,
  "records_skipped" integer NOT NULL DEFAULT 0,
  "records_updated" integer NOT NULL DEFAULT 0,
  "request_count" integer NOT NULL DEFAULT 0,
  "started_at" timestamp with time zone NOT NULL DEFAULT now(),
  "status" text NOT NULL DEFAULT 'running'::text,
  "window_days" integer,
  CONSTRAINT "recovery_sync_runs_pkey" PRIMARY KEY (id)
);
ALTER TABLE public.recovery_sync_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recovery_sync_runs FROM anon,authenticated;
GRANT SELECT ON public.recovery_sync_runs TO authenticated;
GRANT ALL ON public.recovery_sync_runs TO service_role;
CREATE POLICY "Staff read recovery sync runs" ON public.recovery_sync_runs FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));
CREATE TABLE public.compound_evidence (
  "affected_project_count" integer,
  "affected_property_count" integer,
  "company_id" uuid,
  "compound_type" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "dedupe_key" text NOT NULL,
  "elapsed_days" integer,
  "event_count" integer,
  "event_date" date,
  "event_id" uuid,
  "event_signal_id" uuid,
  "event_type" text,
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "intersection_basis" text,
  "link_method" text NOT NULL DEFAULT 'COMPOUND_DERIVED'::text,
  "permit_date" date,
  "permit_signal_ids" uuid[] NOT NULL DEFAULT '{}'::uuid[],
  "permit_type" text,
  "project_id" uuid,
  "property_id" uuid,
  "reason" text NOT NULL,
  "service_relevance_match" text[] NOT NULL DEFAULT '{}'::text[],
  "supporting_project_ids" uuid[] NOT NULL DEFAULT '{}'::uuid[],
  "supporting_signal_ids" uuid[] NOT NULL DEFAULT '{}'::uuid[],
  "time_window_days" integer,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "compound_evidence_company_id_fkey" FOREIGN KEY (company_id) REFERENCES intel_companies(id) ON DELETE CASCADE,
  CONSTRAINT "compound_evidence_dedupe_key_key" UNIQUE (dedupe_key),
  CONSTRAINT "compound_evidence_event_id_fkey" FOREIGN KEY (event_id) REFERENCES intel_events(id) ON DELETE CASCADE,
  CONSTRAINT "compound_evidence_event_signal_id_fkey" FOREIGN KEY (event_signal_id) REFERENCES event_signals(id) ON DELETE CASCADE,
  CONSTRAINT "compound_evidence_pkey" PRIMARY KEY (id),
  CONSTRAINT "compound_evidence_project_id_fkey" FOREIGN KEY (project_id) REFERENCES intel_projects(id) ON DELETE CASCADE,
  CONSTRAINT "compound_evidence_property_id_fkey" FOREIGN KEY (property_id) REFERENCES intel_properties(id) ON DELETE CASCADE
);
ALTER TABLE public.compound_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.compound_evidence FROM anon,authenticated;
GRANT SELECT ON public.compound_evidence TO authenticated;
GRANT ALL ON public.compound_evidence TO service_role;
CREATE POLICY "staff read compound evidence" ON public.compound_evidence FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));
CREATE TABLE public.compounding_runs (
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "dry_run" boolean NOT NULL DEFAULT false,
  "error" text,
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "started_at" timestamp with time zone NOT NULL DEFAULT now(),
  "stats" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "status" text NOT NULL DEFAULT 'RUNNING'::text,
  CONSTRAINT "compounding_runs_pkey" PRIMARY KEY (id)
);
ALTER TABLE public.compounding_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.compounding_runs FROM anon,authenticated;
GRANT SELECT ON public.compounding_runs TO authenticated;
GRANT ALL ON public.compounding_runs TO service_role;
CREATE POLICY "staff read compounding runs" ON public.compounding_runs FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));
CREATE INDEX idx_event_signal_links_signal ON public.event_signal_links USING btree (signal_id);
CREATE INDEX idx_event_signal_links_entity ON public.event_signal_links USING btree (entity_type, entity_id);
CREATE INDEX idx_event_signals_event_id ON public.event_signals USING btree (event_id);
CREATE INDEX idx_event_signals_source ON public.event_signals USING btree (source);
CREATE INDEX idx_event_signals_trigger_date ON public.event_signals USING btree (trigger_date DESC);
CREATE INDEX idx_event_signals_event_type ON public.event_signals USING btree (event_type);
COMMIT;
SELECT count(*) AS target_tables FROM pg_tables WHERE schemaname='public';
