-- 009_functions_triggers.sql

-- 1. Auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_properties_updated_at ON public.properties;
CREATE TRIGGER trg_properties_updated_at BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_communities_updated_at ON public.communities;
CREATE TRIGGER trg_communities_updated_at BEFORE UPDATE ON public.communities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Auto-create profile on auth.users signup (never allows ADMIN self-registration)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_role text;
BEGIN
  requested_role := upper(coalesce(NEW.raw_user_meta_data->>'role', 'BUYER'));
  IF requested_role NOT IN ('BUYER', 'OWNER') THEN
    requested_role := 'BUYER';
  END IF;

  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    coalesce(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Good Realty User'),
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    requested_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 3. Prevent non-admin role escalation & force re-approval on major property edits
CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'ADMIN') THEN
      RAISE EXCEPTION 'Only administrators can change user roles';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_role ON public.profiles;
CREATE TRIGGER trg_guard_profile_role BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role_change();

CREATE OR REPLACE FUNCTION public.sync_property_approval_and_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_rec record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR admin_rec IN SELECT id FROM public.profiles WHERE role = 'ADMIN' LOOP
      INSERT INTO public.notifications (recipient_id, title, message, notification_type, related_id)
      VALUES (admin_rec.id, 'New property submitted', NEW.title || ' is awaiting review.', 'PROPERTY_SUBMITTED', NEW.id);
    END LOOP;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('APPROVED', 'REJECTED') THEN
    INSERT INTO public.property_approvals (property_id, admin_id, action, rejection_reason)
    VALUES (NEW.id, coalesce(NEW.approved_by, auth.uid()), NEW.status, NEW.rejection_reason);

    INSERT INTO public.notifications (recipient_id, title, message, notification_type, related_id)
    VALUES (
      NEW.owner_id,
      'Property ' || lower(NEW.status),
      CASE WHEN NEW.status = 'APPROVED' THEN NEW.title || ' is now live.' ELSE NEW.title || ' was rejected: ' || coalesce(NEW.rejection_reason, '') END,
      'PROPERTY_' || NEW.status,
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_property_lifecycle ON public.properties;
CREATE TRIGGER trg_property_lifecycle AFTER INSERT OR UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.sync_property_approval_and_notify();

-- 4. Community membership notifications
CREATE OR REPLACE FUNCTION public.notify_community_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  comm record;
BEGIN
  SELECT id, name, owner_id INTO comm FROM public.communities WHERE id = NEW.community_id;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (recipient_id, title, message, notification_type, related_id)
    VALUES (comm.owner_id, 'New community join request', 'A buyer requested to join ' || comm.name, 'COMMUNITY_JOIN_REQUEST', comm.id);
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('APPROVED', 'REJECTED') THEN
    INSERT INTO public.notifications (recipient_id, title, message, notification_type, related_id)
    VALUES (NEW.buyer_id, 'Community membership ' || lower(NEW.status), 'Your request for ' || comm.name || ' was ' || lower(NEW.status) || '.', 'COMMUNITY_' || NEW.status, comm.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_community_member_notify ON public.community_members;
CREATE TRIGGER trg_community_member_notify AFTER INSERT OR UPDATE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.notify_community_membership();
