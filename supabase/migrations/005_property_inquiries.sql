-- 005_property_inquiries.sql

CREATE TABLE IF NOT EXISTS public.property_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL,
  contact_phone text NOT NULL,
  status text NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'VISIT_DONE', 'CLOSED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS property_inquiries_prop_idx ON public.property_inquiries(property_id);
CREATE INDEX IF NOT EXISTS property_inquiries_buyer_idx ON public.property_inquiries(buyer_id);
CREATE INDEX IF NOT EXISTS property_inquiries_owner_idx ON public.property_inquiries(owner_id);
