-- Good Realty Marketplace — Migration 003
-- Owner Private Circle / Community System (communities & community_members)

BEGIN;

CREATE TABLE IF NOT EXISTS communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  cover_image text,
  private_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS communities_owner_idx ON communities(owner_id);

CREATE TABLE IF NOT EXISTS community_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, buyer_id)
);

CREATE INDEX IF NOT EXISTS community_members_buyer_idx ON community_members(buyer_id, status);

ALTER TABLE communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_members ENABLE ROW LEVEL SECURITY;

-- Public can read basic community metadata; private_notes is filtered at API/view layer
DROP POLICY IF EXISTS communities_public_select ON communities;
CREATE POLICY communities_public_select ON communities FOR SELECT USING (true);

DROP POLICY IF EXISTS communities_owner_write ON communities;
CREATE POLICY communities_owner_write ON communities FOR ALL
  USING (owner_id = public.current_app_user_id() OR public.has_app_role('admin'))
  WITH CHECK (owner_id = public.current_app_user_id() OR public.has_app_role('admin'));

DROP POLICY IF EXISTS community_members_select ON community_members;
CREATE POLICY community_members_select ON community_members FOR SELECT
  USING (
    buyer_id = public.current_app_user_id()
    OR public.has_app_role('admin')
    OR EXISTS (
      SELECT 1 FROM communities c
      WHERE c.id = community_members.community_id AND c.owner_id = public.current_app_user_id()
    )
  );

DROP POLICY IF EXISTS community_members_buyer_insert ON community_members;
CREATE POLICY community_members_buyer_insert ON community_members FOR INSERT
  WITH CHECK (
    buyer_id = public.current_app_user_id()
    AND status = 'PENDING'
  );

DROP POLICY IF EXISTS community_members_owner_update ON community_members;
CREATE POLICY community_members_owner_update ON community_members FOR UPDATE
  USING (
    public.has_app_role('admin')
    OR EXISTS (
      SELECT 1 FROM communities c
      WHERE c.id = community_members.community_id AND c.owner_id = public.current_app_user_id()
    )
  )
  WITH CHECK (
    public.has_app_role('admin')
    OR EXISTS (
      SELECT 1 FROM communities c
      WHERE c.id = community_members.community_id AND c.owner_id = public.current_app_user_id()
    )
  );

COMMIT;
