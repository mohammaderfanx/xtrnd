ALTER TABLE public.trending_items ADD COLUMN IF NOT EXISTS media_urls text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.trending_items ADD COLUMN IF NOT EXISTS media_description text;

CREATE TABLE public.plugins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  webhook_url text NOT NULL CHECK (webhook_url ~ '^https://' AND char_length(webhook_url) <= 500),
  events text[] NOT NULL DEFAULT '{agent.hit}',
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plugins TO authenticated;
GRANT ALL ON public.plugins TO service_role;
ALTER TABLE public.plugins ENABLE ROW LEVEL SECURITY;
CREATE INDEX plugins_author_idx ON public.plugins(author_id);
CREATE POLICY "Read public or own plugins" ON public.plugins FOR SELECT TO authenticated USING (is_public OR author_id = (select auth.uid()));
CREATE POLICY "Authors insert plugins" ON public.plugins FOR INSERT TO authenticated WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors update plugins" ON public.plugins FOR UPDATE TO authenticated USING (author_id = (select auth.uid())) WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors delete plugins" ON public.plugins FOR DELETE TO authenticated USING (author_id = (select auth.uid()));

CREATE TABLE public.plugin_installs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plugin_id uuid NOT NULL REFERENCES public.plugins(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  signing_secret text NOT NULL DEFAULT encode(extensions.gen_random_bytes(24), 'hex'),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, plugin_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plugin_installs TO authenticated;
GRANT ALL ON public.plugin_installs TO service_role;
ALTER TABLE public.plugin_installs ENABLE ROW LEVEL SECURITY;
CREATE INDEX plugin_installs_plugin_idx ON public.plugin_installs(plugin_id);
CREATE POLICY "Own installs read" ON public.plugin_installs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own installs insert" ON public.plugin_installs FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND plugin_id IN (SELECT id FROM public.plugins));
CREATE POLICY "Own installs update" ON public.plugin_installs FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own installs delete" ON public.plugin_installs FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.plugin_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  install_id uuid NOT NULL REFERENCES public.plugin_installs(id) ON DELETE CASCADE,
  item_id uuid REFERENCES public.trending_items(id) ON DELETE CASCADE,
  event text NOT NULL,
  status int,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (install_id, item_id, event)
);
GRANT SELECT ON public.plugin_deliveries TO authenticated;
GRANT ALL ON public.plugin_deliveries TO service_role;
ALTER TABLE public.plugin_deliveries ENABLE ROW LEVEL SECURITY;
CREATE INDEX plugin_deliveries_install_idx ON public.plugin_deliveries(install_id, created_at desc);
CREATE POLICY "Own deliveries read" ON public.plugin_deliveries FOR SELECT TO authenticated USING (install_id IN (SELECT id FROM public.plugin_installs WHERE user_id = (select auth.uid())));

CREATE TYPE public.verdict AS ENUM ('verified','disputed','unverified');
CREATE TABLE public.item_verifications (
  item_id uuid PRIMARY KEY REFERENCES public.trending_items(id) ON DELETE CASCADE,
  verdict public.verdict NOT NULL,
  confidence real NOT NULL DEFAULT 0,
  rationale text NOT NULL DEFAULT '',
  checked_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.item_verifications TO anon, authenticated;
GRANT ALL ON public.item_verifications TO service_role;
ALTER TABLE public.item_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Verifications are public" ON public.item_verifications FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.entity_dossiers (
  handle text PRIMARY KEY,
  summary text NOT NULL,
  themes text[] NOT NULL DEFAULT '{}',
  item_count int NOT NULL DEFAULT 0,
  generated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.entity_dossiers TO authenticated;
GRANT ALL ON public.entity_dossiers TO service_role;
ALTER TABLE public.entity_dossiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in read dossiers" ON public.entity_dossiers FOR SELECT TO authenticated USING (true);