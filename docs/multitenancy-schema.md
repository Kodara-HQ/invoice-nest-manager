# Multitenancy schema (apply through Lovable)

The database is managed by Lovable (see `AGENTS.md`), so this change is not a
migration file in the repo. Paste the prompt below into the Lovable editor. The
app code on this branch expects exactly this schema.
The same SQL is in `docs/multitenancy-schema.sql`, which `docs/local-development.md` uses to run the app
on your own computer.

---

**Prompt for Lovable:**

Make the app multitenant by company. Run this SQL as a migration exactly as
written, then regenerate the Supabase types. Do not change any app code.

```sql
-- 1. Tenants, members and invites -------------------------------------------
CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  -- Logo as a small image data URL (the app shrinks it before saving), printed on invoice PDFs.
  logo text CHECK (logo IS NULL OR (logo LIKE 'data:image/%' AND length(logo) <= 500000)),
  -- Contact details printed under FROM on invoices: phone, email, address, one per line.
  details text CHECK (details IS NULL OR length(details) <= 1000),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.company_members (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, user_id)
);
CREATE INDEX company_members_user_id_idx ON public.company_members(user_id);

CREATE TABLE public.company_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email = lower(btrim(email)) AND email <> ''),
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  invited_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, email)
);
CREATE INDEX company_invites_email_idx ON public.company_invites(email);

-- 2. Membership helpers (SECURITY DEFINER so policies do not recurse) --------
CREATE FUNCTION public.is_company_member(cid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.company_members WHERE company_id = cid AND user_id = auth.uid());
$$;

CREATE FUNCTION public.is_company_owner(cid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.company_members WHERE company_id = cid AND user_id = auth.uid() AND role = 'owner');
$$;

CREATE FUNCTION public.current_email() RETURNS text
LANGUAGE sql STABLE AS $$ SELECT lower(btrim(coalesce(auth.jwt() ->> 'email', ''))) $$;

-- 3. Row security for the new tables ------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON public.companies, public.company_members, public.company_invites TO authenticated;
GRANT ALL ON public.companies, public.company_members, public.company_invites TO service_role;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_invites ENABLE ROW LEVEL SECURITY;

-- Members see their company; an invitee sees the company that invited them.
CREATE POLICY "members read company" ON public.companies FOR SELECT TO authenticated
  USING (public.is_company_member(id)
         OR EXISTS (SELECT 1 FROM public.company_invites i WHERE i.company_id = id AND i.email = public.current_email()));
CREATE POLICY "owners update company" ON public.companies FOR UPDATE TO authenticated
  USING (public.is_company_owner(id)) WITH CHECK (public.is_company_owner(id));
CREATE POLICY "owners delete company" ON public.companies FOR DELETE TO authenticated
  USING (public.is_company_owner(id));
-- No INSERT policy: companies are created with create_company().

CREATE POLICY "members read members" ON public.company_members FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));
CREATE POLICY "owners change roles" ON public.company_members FOR UPDATE TO authenticated
  USING (public.is_company_owner(company_id)) WITH CHECK (public.is_company_owner(company_id));
CREATE POLICY "owners remove members, anyone leaves" ON public.company_members FOR DELETE TO authenticated
  USING (public.is_company_owner(company_id) OR user_id = auth.uid());
-- No INSERT policy: members join through create_company() or accept_invite().

CREATE POLICY "members and invitee read invites" ON public.company_invites FOR SELECT TO authenticated
  USING (public.is_company_member(company_id) OR email = public.current_email());
CREATE POLICY "owners invite" ON public.company_invites FOR INSERT TO authenticated
  WITH CHECK (public.is_company_owner(company_id));
CREATE POLICY "owners revoke, invitee declines" ON public.company_invites FOR DELETE TO authenticated
  USING (public.is_company_owner(company_id) OR email = public.current_email());

-- A company must always keep at least one owner (skipped while the company itself is being deleted).
CREATE FUNCTION public.keep_one_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.role = 'owner'
     AND (TG_OP = 'DELETE' OR NEW.role <> 'owner')
     AND EXISTS (SELECT 1 FROM public.companies WHERE id = OLD.company_id)
     AND NOT EXISTS (SELECT 1 FROM public.company_members
                     WHERE company_id = OLD.company_id AND role = 'owner' AND user_id <> OLD.user_id) THEN
    RAISE EXCEPTION 'A company needs at least one owner. Make someone else an owner first.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER company_members_keep_one_owner BEFORE UPDATE OR DELETE ON public.company_members
  FOR EACH ROW EXECUTE FUNCTION public.keep_one_owner();

-- 4. RPCs ----------------------------------------------------------------------
CREATE FUNCTION public.create_company(company_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  INSERT INTO public.companies (name, created_by) VALUES (btrim(company_name), auth.uid()) RETURNING id INTO cid;
  INSERT INTO public.company_members (company_id, user_id, email, role)
    VALUES (cid, auth.uid(), public.current_email(), 'owner');
  RETURN cid;
END $$;

CREATE FUNCTION public.accept_invite(invite_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.company_invites;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO inv FROM public.company_invites WHERE id = invite_id AND email = public.current_email();
  IF NOT FOUND THEN RAISE EXCEPTION 'Invite not found'; END IF;
  INSERT INTO public.company_members (company_id, user_id, email, role)
    VALUES (inv.company_id, auth.uid(), inv.email, inv.role)
    ON CONFLICT (company_id, user_id) DO NOTHING;
  DELETE FROM public.company_invites WHERE id = inv.id;
  RETURN inv.company_id;
END $$;

REVOKE ALL ON FUNCTION public.create_company(text), public.accept_invite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_company(text), public.accept_invite(uuid) TO authenticated;

-- 5. Scope clients and invoices to a company -----------------------------------
ALTER TABLE public.clients ADD COLUMN company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.invoices ADD COLUMN company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE;

-- Every user who already has data gets one company that owns it.
DO $$
DECLARE r record; cid uuid;
BEGIN
  FOR r IN SELECT u.id, lower(u.email) AS email FROM auth.users u
           WHERE u.id IN (SELECT user_id FROM public.clients UNION SELECT user_id FROM public.invoices) LOOP
    INSERT INTO public.companies (name, created_by) VALUES ('Zentrix Technologies', r.id) RETURNING id INTO cid;
    INSERT INTO public.company_members (company_id, user_id, email, role) VALUES (cid, r.id, coalesce(r.email, ''), 'owner');
    UPDATE public.clients SET company_id = cid WHERE user_id = r.id;
    UPDATE public.invoices SET company_id = cid WHERE user_id = r.id;
  END LOOP;
END $$;

ALTER TABLE public.clients ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE public.invoices ALTER COLUMN company_id SET NOT NULL;
CREATE INDEX clients_company_id_idx ON public.clients(company_id);
CREATE INDEX invoices_company_id_idx ON public.invoices(company_id);

-- An invoice may only point at a client of its own company.
ALTER TABLE public.clients ADD CONSTRAINT clients_id_company_id_key UNIQUE (id, company_id);
ALTER TABLE public.invoices DROP CONSTRAINT invoices_client_id_fkey;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_client_id_fkey
  FOREIGN KEY (client_id, company_id) REFERENCES public.clients(id, company_id) ON DELETE SET NULL (client_id);

DROP POLICY "own clients" ON public.clients;
DROP POLICY "own invoices" ON public.invoices;
CREATE POLICY "company clients" ON public.clients FOR ALL TO authenticated
  USING (public.is_company_member(company_id)) WITH CHECK (public.is_company_member(company_id));
CREATE POLICY "company invoices" ON public.invoices FOR ALL TO authenticated
  USING (public.is_company_member(company_id)) WITH CHECK (public.is_company_member(company_id));
```

Also in Supabase Auth settings: turn on email sign-up and make sure **Confirm
email** is on. Invites are matched by email address, so an unconfirmed address
must never be able to accept one.
