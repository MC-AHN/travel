ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS admin_token TEXT,
  ADD COLUMN IF NOT EXISTS admin_token_expires_at TIMESTAMPTZ;

DROP TABLE IF EXISTS public.admin_sessions;
DROP TABLE IF EXISTS public.registration_status_history;

CREATE OR REPLACE FUNCTION public.update_registration_payment_status(
  p_registration_id UUID,
  p_admin_user_id UUID,
  p_new_status TEXT,
  p_proof_drive_url TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_registration public.registration_drafts%ROWTYPE;
BEGIN
  IF p_new_status NOT IN ('unpaid', 'paid', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid payment status';
  END IF;

  SELECT * INTO current_registration
  FROM public.registration_drafts
  WHERE id = p_registration_id AND status = 'submitted'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF current_registration.payment_status = p_new_status
     AND current_registration.proof_drive_url IS NOT DISTINCT FROM p_proof_drive_url THEN
    RETURN jsonb_build_object('changed', FALSE);
  END IF;

  UPDATE public.registration_drafts
  SET payment_status = p_new_status,
      proof_drive_url = p_proof_drive_url,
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
