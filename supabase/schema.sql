CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 160),
  phone text NOT NULL UNIQUE CHECK (phone ~ '^\+1[2-9][0-9]{9}$'),
  email text,
  source text NOT NULL CHECK (source IN ('website', 'instagram', 'facebook', 'phone', 'referral')),
  budget numeric(12, 2) CHECK (budget IS NULL OR budget >= 0),
  looking_for text CHECK (looking_for IS NULL OR char_length(looking_for) <= 300),
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'contacted', 'qualified', 'closed_won', 'closed_lost')),
  notes jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(notes) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS leads_created_at_id_idx
  ON public.leads (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS leads_status_created_at_id_idx
  ON public.leads (status, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS leads_source_created_at_id_idx
  ON public.leads (source, created_at DESC, id DESC);

CREATE OR REPLACE FUNCTION public.set_leads_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS leads_set_updated_at ON public.leads;
CREATE TRIGGER leads_set_updated_at
  BEFORE UPDATE ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.set_leads_updated_at();

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- The API appends notes and changes status through this compare-and-update function.
-- It keeps note appends atomic and avoids overwriting a concurrent status change.
CREATE OR REPLACE FUNCTION public.patch_lead(
  p_lead_id uuid,
  p_expected_status text,
  p_new_status text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS SETOF public.leads
LANGUAGE sql
AS $function$
  UPDATE public.leads AS lead
  SET status = COALESCE(p_new_status, lead.status),
      notes = CASE
        WHEN p_note IS NULL THEN lead.notes
        ELSE lead.notes || jsonb_build_array(
          jsonb_build_object('text', p_note, 'added_at', now())
        )
      END
  WHERE lead.id = p_lead_id
    AND lead.status = p_expected_status
  RETURNING lead.*;
$function$;

REVOKE ALL ON FUNCTION public.patch_lead(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.patch_lead(uuid, text, text, text) TO service_role;
