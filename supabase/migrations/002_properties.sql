-- 002_properties.sql
-- Properties table with ₹5 Crore (50,000,000 INR) floor and PENDING/APPROVED/REJECTED workflow

CREATE TABLE IF NOT EXISTS public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  property_type text NOT NULL CHECK (property_type IN ('villa', 'penthouse', 'apartment', 'floor', 'plot')),
  listing_type text NOT NULL DEFAULT 'SALE' CHECK (listing_type IN ('SALE')),
  price bigint NOT NULL CHECK (price >= 50000000),
  city text NOT NULL CHECK (city IN ('Gurugram', 'Delhi', 'Noida')),
  state text NOT NULL DEFAULT 'Delhi NCR',
  full_address text NOT NULL,
  pincode text,
  latitude numeric CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric CHECK (longitude BETWEEN -180 AND 180),
  bedrooms integer NOT NULL DEFAULT 0 CHECK (bedrooms >= 0),
  bathrooms integer NOT NULL DEFAULT 0 CHECK (bathrooms >= 0),
  area numeric NOT NULL CHECK (area > 0),
  area_unit text NOT NULL DEFAULT 'sq_ft',
  furnishing_status text DEFAULT 'Semi-furnished',
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by uuid REFERENCES public.profiles(id)
);

CREATE INDEX IF NOT EXISTS properties_status_city_idx ON public.properties(status, city, property_type, price);
CREATE INDEX IF NOT EXISTS properties_owner_idx ON public.properties(owner_id);
