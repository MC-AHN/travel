ALTER TABLE public.registration_drafts
  ADD COLUMN IF NOT EXISTS travelers_data JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(travelers_data) = 'array');
