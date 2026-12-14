-- Commit enum additions separately before use on existing installations.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'scan_tech';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'bim_consultant';
