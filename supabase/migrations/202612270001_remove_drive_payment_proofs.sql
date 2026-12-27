DROP FUNCTION IF EXISTS public.update_registration_payment_status(UUID, UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.update_registration_payment_status(UUID, UUID, TEXT, TEXT);

ALTER TABLE public.registration_drafts
  DROP COLUMN IF EXISTS proof_drive_url;

CREATE OR REPLACE FUNCTION public.update_registration_payment_status(
  p_registration_id UUID,
  p_admin_user_id UUID,
  p_new_status TEXT,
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

  IF p_proof_storage_path IS NOT NULL THEN
    SELECT * INTO proof_media
    FROM public.payment_proof_media
    WHERE stored_name = p_proof_storage_path
      AND stored_name LIKE p_registration_id::TEXT || '/%';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Payment proof file is invalid';
    END IF;
  END IF;

  IF p_new_status = 'paid' AND p_proof_storage_path IS NULL THEN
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
     AND current_registration.proof_storage_path IS NOT DISTINCT FROM p_proof_storage_path THEN
    RETURN jsonb_build_object('changed', FALSE);
  END IF;

  UPDATE public.registration_drafts
  SET payment_status = p_new_status,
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

REVOKE ALL ON FUNCTION public.update_registration_payment_status(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_registration_payment_status(UUID, UUID, TEXT, TEXT) TO service_role;
