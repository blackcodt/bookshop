
-- Enums
CREATE TYPE public.app_role AS ENUM ('admin', 'management', 'staff');
CREATE TYPE public.customer_type AS ENUM ('child', 'juvenile', 'adult');
CREATE TYPE public.payment_method AS ENUM ('transfer', 'cash');
CREATE TYPE public.tool_status AS ENUM ('in_use', 'finished');

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- User roles
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- has_role function (security definer to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  );
$$;

-- Helper: get current user's highest role
CREATE OR REPLACE FUNCTION public.current_role_rank()
RETURNS INT
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(MAX(CASE role
    WHEN 'admin' THEN 3
    WHEN 'management' THEN 2
    WHEN 'staff' THEN 1
  END), 0) FROM public.user_roles WHERE user_id = auth.uid();
$$;

-- Public: check if any admin exists (for first-launch bootstrap)
CREATE OR REPLACE FUNCTION public.has_any_admin()
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin');
$$;
GRANT EXECUTE ON FUNCTION public.has_any_admin() TO anon, authenticated;

-- Services
CREATE TABLE public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'scissors',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

-- Styles
CREATE TABLE public.styles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID REFERENCES public.services(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  default_price INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.styles ENABLE ROW LEVEL SECURITY;

-- Tools
CREATE TABLE public.tools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  status public.tool_status NOT NULL DEFAULT 'in_use',
  cost INT NOT NULL DEFAULT 0,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;

-- Tool purchases log
CREATE TABLE public.tool_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_name TEXT NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  unit_cost INT NOT NULL DEFAULT 0,
  recorded_by UUID REFERENCES auth.users(id),
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.tool_purchases ENABLE ROW LEVEL SECURITY;

-- Records (work entries)
CREATE TABLE public.records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_uuid UUID UNIQUE,
  service_id UUID NOT NULL REFERENCES public.services(id),
  staff_id UUID NOT NULL REFERENCES auth.users(id),
  recorded_by UUID NOT NULL REFERENCES auth.users(id),
  customer_type public.customer_type NOT NULL,
  price INT NOT NULL,
  paid BOOLEAN NOT NULL DEFAULT true,
  payment_method public.payment_method,
  pending_remark TEXT,
  style_id UUID REFERENCES public.styles(id),
  commission INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.records ENABLE ROW LEVEL SECURITY;

-- Record tools (many-to-many)
CREATE TABLE public.record_tools (
  record_id UUID NOT NULL REFERENCES public.records(id) ON DELETE CASCADE,
  tool_id UUID NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  PRIMARY KEY (record_id, tool_id)
);
ALTER TABLE public.record_tools ENABLE ROW LEVEL SECURITY;

-- Settings
CREATE TABLE public.settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- ===== RLS Policies =====

-- Profiles
CREATE POLICY "Profiles readable by authenticated" ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid());
CREATE POLICY "Admins update any profile" ON public.profiles
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins insert profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') OR id = auth.uid());

-- User roles
CREATE POLICY "Roles readable by authenticated" ON public.user_roles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Services
CREATE POLICY "Services readable" ON public.services
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage services" ON public.services
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Styles
CREATE POLICY "Styles readable" ON public.styles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage styles" ON public.styles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Tools
CREATE POLICY "Tools readable" ON public.tools
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage tools" ON public.tools
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Management add tools" ON public.tools
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'management'));
CREATE POLICY "Management mark finished" ON public.tools
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'management'));

-- Tool purchases
CREATE POLICY "Tool purchases readable" ON public.tool_purchases
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin/mgmt add purchases" ON public.tool_purchases
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'management'));
CREATE POLICY "Admins manage purchases" ON public.tool_purchases
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Records
CREATE POLICY "Staff read own records" ON public.records
  FOR SELECT TO authenticated USING (staff_id = auth.uid());
CREATE POLICY "Admin/mgmt read all records" ON public.records
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'management')
  );
CREATE POLICY "Insert own records" ON public.records
  FOR INSERT TO authenticated
  WITH CHECK (recorded_by = auth.uid());
CREATE POLICY "Admins manage records" ON public.records
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Record tools follow record visibility
CREATE POLICY "Record tools readable" ON public.record_tools
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.records r WHERE r.id = record_id AND (
      r.staff_id = auth.uid()
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'management')
    ))
  );
CREATE POLICY "Insert record tools for own records" ON public.record_tools
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM public.records r WHERE r.id = record_id AND r.recorded_by = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

-- Settings
CREATE POLICY "Settings readable" ON public.settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage settings" ON public.settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ===== Triggers =====

-- Auto-create profile + auto-assign admin role to first user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  has_admin BOOLEAN;
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));

  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') INTO has_admin;
  IF NOT has_admin THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'staff');
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===== Seed =====
INSERT INTO public.services (name, icon) VALUES ('Barbing Saloon', 'scissors');
INSERT INTO public.settings (key, value) VALUES
  ('commission', '{"divisor": 3, "round_step": 100}'::jsonb),
  ('price_mins', '{"child": 100, "juvenile": 200, "adult": 300}'::jsonb);
