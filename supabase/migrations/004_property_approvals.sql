-- 004_property_approvals.sql

CREATE TABLE IF NOT EXISTS public.property_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  admin_id uuid NOT NULL REFERENCES public.profiles(id),
  action text NOT NULL CHECK (action IN ('APPROVED', 'REJECTED')),
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS property_approvals_prop_idx ON public.property_approvals(property_id, created_at DESC);
