ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS excluded_scope text,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS pre_archive_status text;
ALTER TABLE public.contact_candidates
  ADD COLUMN IF NOT EXISTS entity_type_review boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS history jsonb NOT NULL DEFAULT '[]'::jsonb;