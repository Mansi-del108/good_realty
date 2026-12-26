-- 010_rls_policies.sql

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'ADMIN');
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- Properties
DROP POLICY IF EXISTS properties_select ON public.properties;
CREATE POLICY properties_select ON public.properties FOR SELECT
  USING (status = 'APPROVED' OR owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS properties_insert ON public.properties;
CREATE POLICY properties_insert ON public.properties FOR INSERT
  WITH CHECK (
    owner_id = auth.uid()
    AND status = 'PENDING'
    AND price >= 50000000
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('OWNER', 'ADMIN'))
  );

DROP POLICY IF EXISTS properties_update ON public.properties;
CREATE POLICY properties_update ON public.properties FOR UPDATE
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (owner_id = auth.uid() AND status = 'PENDING' AND price >= 50000000)
  );

-- Property Images
DROP POLICY IF EXISTS property_images_select ON public.property_images;
CREATE POLICY property_images_select ON public.property_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_images.property_id
        AND (p.status = 'APPROVED' OR p.owner_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS property_images_write ON public.property_images;
CREATE POLICY property_images_write ON public.property_images FOR ALL
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_images.property_id AND p.owner_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_images.property_id AND p.owner_id = auth.uid())
  );

-- Property Approvals (Admin write, Owner/Admin read)
DROP POLICY IF EXISTS property_approvals_select ON public.property_approvals;
CREATE POLICY property_approvals_select ON public.property_approvals FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_approvals.property_id AND p.owner_id = auth.uid())
  );

DROP POLICY IF EXISTS property_approvals_admin_insert ON public.property_approvals;
CREATE POLICY property_approvals_admin_insert ON public.property_approvals FOR INSERT
  WITH CHECK (public.is_admin());

-- Property Inquiries
DROP POLICY IF EXISTS property_inquiries_select ON public.property_inquiries;
CREATE POLICY property_inquiries_select ON public.property_inquiries FOR SELECT
  USING (buyer_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS property_inquiries_insert ON public.property_inquiries;
CREATE POLICY property_inquiries_insert ON public.property_inquiries FOR INSERT
  WITH CHECK (
    buyer_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_inquiries.property_id AND p.status = 'APPROVED')
  );

-- Communities
DROP POLICY IF EXISTS communities_select ON public.communities;
CREATE POLICY communities_select ON public.communities FOR SELECT USING (is_active = true OR owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS communities_write ON public.communities;
CREATE POLICY communities_write ON public.communities FOR ALL
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (owner_id = auth.uid() AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'OWNER'))
  );

-- Community Members
DROP POLICY IF EXISTS community_members_select ON public.community_members;
CREATE POLICY community_members_select ON public.community_members FOR SELECT
  USING (
    buyer_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.communities c WHERE c.id = community_members.community_id AND c.owner_id = auth.uid())
  );

DROP POLICY IF EXISTS community_members_insert ON public.community_members;
CREATE POLICY community_members_insert ON public.community_members FOR INSERT
  WITH CHECK (buyer_id = auth.uid() AND status = 'PENDING');

DROP POLICY IF EXISTS community_members_update ON public.community_members;
CREATE POLICY community_members_update ON public.community_members FOR UPDATE
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.communities c WHERE c.id = community_members.community_id AND c.owner_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.communities c WHERE c.id = community_members.community_id AND c.owner_id = auth.uid())
  );

-- Notifications
DROP POLICY IF EXISTS notifications_select_update ON public.notifications;
CREATE POLICY notifications_select_update ON public.notifications FOR ALL
  USING (recipient_id = auth.uid() OR public.is_admin())
  WITH CHECK (recipient_id = auth.uid() OR public.is_admin());
