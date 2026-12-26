-- 007_community_members.sql

CREATE TABLE IF NOT EXISTS public.community_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id),
  UNIQUE (community_id, buyer_id)
);

CREATE INDEX IF NOT EXISTS community_members_buyer_idx ON public.community_members(buyer_id, status);
CREATE INDEX IF NOT EXISTS community_members_comm_idx ON public.community_members(community_id, status);
