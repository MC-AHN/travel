CREATE TABLE IF NOT EXISTS public.payment_proof_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stored_name TEXT NOT NULL UNIQUE CHECK (char_length(stored_name) <= 255),
  original_name TEXT NOT NULL CHECK (char_length(original_name) BETWEEN 1 AND 255),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  byte_size BIGINT NOT NULL CHECK (byte_size > 0 AND byte_size <= 15728640),
  uploaded_by_admin_id UUID NOT NULL REFERENCES public.admin_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.payment_proof_media ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_proof_media FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_proof_media TO service_role;

ALTER TABLE public.registration_drafts
  ADD COLUMN IF NOT EXISTS proof_storage_path TEXT
    REFERENCES public.payment_proof_media(stored_name) ON DELETE RESTRICT;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-proofs',
  'payment-proofs',
  FALSE,
  15728640,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP FUNCTION IF EXISTS public.update_registration_payment_status(UUID, UUID, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.update_registration_payment_status(
  p_registration_id UUID,
  p_admin_user_id UUID,
  p_new_status TEXT,
  p_proof_drive_url TEXT,
  p_proof_storage_path TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_registration public.registration_drafts%ROWTYPE;
  proof_media public.payment_proof_media%ROWTYPE;
BEGIN
  IF p_new_status NOT IN ('unpaid', 'paid', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid payment status';
  END IF;

  IF p_proof_drive_url IS NOT NULL AND p_proof_storage_path IS NOT NULL THEN
    RAISE EXCEPTION 'Select one payment proof source';
  END IF;

  IF p_proof_storage_path IS NOT NULL THEN
    SELECT * INTO proof_media
    FROM public.payment_proof_media
    WHERE stored_name = p_proof_storage_path
      AND stored_name LIKE p_registration_id::TEXT || '/%';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Payment proof file is invalid';
    END IF;
  END IF;

  IF p_new_status = 'paid' AND p_proof_drive_url IS NULL AND p_proof_storage_path IS NULL THEN
    RAISE EXCEPTION 'A payment proof is required for paid status';
  END IF;

  SELECT * INTO current_registration
  FROM public.registration_drafts
  WHERE id = p_registration_id AND status = 'submitted'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF current_registration.payment_status = p_new_status
     AND current_registration.proof_drive_url IS NOT DISTINCT FROM p_proof_drive_url
     AND current_registration.proof_storage_path IS NOT DISTINCT FROM p_proof_storage_path THEN
    RETURN jsonb_build_object('changed', FALSE);
  END IF;

  UPDATE public.registration_drafts
  SET payment_status = p_new_status,
      proof_drive_url = p_proof_drive_url,
      proof_storage_path = p_proof_storage_path,
      paid_at = CASE
        WHEN p_new_status = 'paid' THEN COALESCE(current_registration.paid_at, NOW())
        ELSE NULL
      END,
      updated_by_admin_id = p_admin_user_id,
      updated_at = NOW()
  WHERE id = p_registration_id;

  RETURN jsonb_build_object('changed', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.update_registration_payment_status(UUID, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_registration_payment_status(UUID, UUID, TEXT, TEXT, TEXT) TO service_role;
