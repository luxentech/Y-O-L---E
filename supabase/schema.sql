-- =============================================================================
-- Tafra (طَفْرة) Podcast Platform — Isolated Supabase Schema Backup
-- Target Project: elevate-platform (uhjstvlhlkcewmquhrnj)
-- Isolation Rule: ALL objects use the `tafra_` prefix (`tafra-` for buckets).
-- ZERO modifications to any existing Wasla/Elevate tables, functions, or buckets.
-- =============================================================================

-- 1. Helper: Updated-At Trigger Function
CREATE OR REPLACE FUNCTION public.tafra_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Admin Profiles (SQL-only provisioning; NO non-admin write policies)
CREATE TABLE IF NOT EXISTS public.tafra_admin_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT 'مدير المنصة',
  email text DEFAULT '',
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin', 'editor')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Security Helper: tafra_is_admin()
CREATE OR REPLACE FUNCTION public.tafra_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tafra_admin_profiles
    WHERE id = auth.uid()
  );
$$;

-- 4. Listener / User Profiles
CREATE TABLE IF NOT EXISTS public.tafra_user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  age integer CHECK (age IS NULL OR (age >= 10 AND age <= 100)),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS tafra_user_profiles_updated_at ON public.tafra_user_profiles;
CREATE TRIGGER tafra_user_profiles_updated_at
  BEFORE UPDATE ON public.tafra_user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.tafra_set_updated_at();

-- 5. Episodes
CREATE TABLE IF NOT EXISTS public.tafra_episodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  host_name text NOT NULL DEFAULT 'فريق طَفْرة',
  guest_name text NOT NULL DEFAULT '',
  guest_role text DEFAULT '',
  guest_bio text DEFAULT '',
  category text NOT NULL DEFAULT 'قصص النجاح',
  video_url text DEFAULT '',
  audio_url text DEFAULT '',
  thumbnail_url text DEFAULT '',
  duration text DEFAULT '00:00',
  episode_number integer,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published')),
  is_featured boolean NOT NULL DEFAULT false,
  allow_comments boolean NOT NULL DEFAULT true,
  views_count integer NOT NULL DEFAULT 0,
  likes_count integer NOT NULL DEFAULT 0,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tafra_episodes_status_pub
  ON public.tafra_episodes (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_tafra_episodes_category
  ON public.tafra_episodes (category);
CREATE INDEX IF NOT EXISTS idx_tafra_episodes_featured
  ON public.tafra_episodes (is_featured);

DROP TRIGGER IF EXISTS tafra_episodes_updated_at ON public.tafra_episodes;
CREATE TRIGGER tafra_episodes_updated_at
  BEFORE UPDATE ON public.tafra_episodes
  FOR EACH ROW EXECUTE FUNCTION public.tafra_set_updated_at();

-- 6. Partners / Sponsors
CREATE TABLE IF NOT EXISTS public.tafra_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  logo_url text DEFAULT '',
  website_url text DEFAULT '',
  description text DEFAULT '',
  tier text NOT NULL DEFAULT 'partner' CHECK (tier IN ('strategic', 'gold', 'silver', 'media', 'community', 'partner')),
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tafra_partners_active_order
  ON public.tafra_partners (is_active, display_order ASC);

DROP TRIGGER IF EXISTS tafra_partners_updated_at ON public.tafra_partners;
CREATE TRIGGER tafra_partners_updated_at
  BEFORE UPDATE ON public.tafra_partners
  FOR EACH ROW EXECUTE FUNCTION public.tafra_set_updated_at();

-- 7. Public Form Submissions (INSERT-only for public; SELECT admin-only)
CREATE TABLE IF NOT EXISTS public.tafra_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('story_nomination', 'podcast_request', 'partner_inquiry', 'contact', 'newsletter')),
  name text NOT NULL DEFAULT '',
  email text DEFAULT '',
  phone text DEFAULT '',
  message text DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tafra_submissions_type_status
  ON public.tafra_submissions (type, status, created_at DESC);

-- 8. Site Settings (Singleton Row id = 1)
CREATE TABLE IF NOT EXISTS public.tafra_site_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_name text NOT NULL DEFAULT 'طَفْرة',
  site_name_en text NOT NULL DEFAULT 'Tafra',
  tagline text NOT NULL DEFAULT 'قصص ملهمة .. من ناس صنعت الفرق',
  hero_eyebrow text NOT NULL DEFAULT 'WELCOME TO TAFRA PODCAST',
  hero_title text NOT NULL DEFAULT 'كل صوت وراه حكاية.',
  hero_subtitle text NOT NULL DEFAULT 'بودكاست عربي شهري يستضيف المنجزين من كل الأعمار ليشاركوا رحلتهم الحقيقية وتجاربهم الملهمة.',
  about_text text NOT NULL DEFAULT 'طَفْرة (Tafra) بودكاست عربي شهري يسلّط الضوء على أشخاص استثنائيين من مختلف الأعمار حققوا إنجازات لافتة ويشاركون معنا كواليس رحلتهم الحقيقية والتحديات التي صنعت الفرق.',
  vision_text text NOT NULL DEFAULT 'أن نصبح المنصة العربية الأولى لرواية قصص المنجزين الحقيقية وإلهام جيل كامل لتحويل شغفه إلى أثر ملموس.',
  mission_text text NOT NULL DEFAULT 'تحويل التجارب الواقعية والرحلات الاستثنائية إلى حلقات صوتية ومرئية هادفة تصنع فرقاً حقيقياً في حياة المستمعين.',
  social_links jsonb NOT NULL DEFAULT '{"youtube":"","spotify":"","instagram":"","tiktok":"","facebook":"","linkedin":""}'::jsonb,
  contact_email text NOT NULL DEFAULT 'hello@tafrapodcast.com',
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS tafra_site_settings_updated_at ON public.tafra_site_settings;
CREATE TRIGGER tafra_site_settings_updated_at
  BEFORE UPDATE ON public.tafra_site_settings
  FOR EACH ROW EXECUTE FUNCTION public.tafra_set_updated_at();

-- 9. Episode Comments
CREATE TABLE IF NOT EXISTS public.tafra_episode_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id uuid NOT NULL REFERENCES public.tafra_episodes(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  content text NOT NULL,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'hidden')),
  is_pinned boolean NOT NULL DEFAULT false,
  admin_reply text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tafra_comments_ep_status
  ON public.tafra_episode_comments (episode_id, status, created_at DESC);

-- 10. User Episode Activity (Saved / Liked / Watched)
CREATE TABLE IF NOT EXISTS public.tafra_user_episode_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  episode_id uuid NOT NULL REFERENCES public.tafra_episodes(id) ON DELETE CASCADE,
  is_saved boolean NOT NULL DEFAULT false,
  is_liked boolean NOT NULL DEFAULT false,
  watched_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, episode_id)
);

CREATE INDEX IF NOT EXISTS idx_tafra_activity_user
  ON public.tafra_user_episode_activity (user_id);

DROP TRIGGER IF EXISTS tafra_user_episode_activity_updated_at ON public.tafra_user_episode_activity;
CREATE TRIGGER tafra_user_episode_activity_updated_at
  BEFORE UPDATE ON public.tafra_user_episode_activity
  FOR EACH ROW EXECUTE FUNCTION public.tafra_set_updated_at();

-- 11. Safe RPC: Increment Episode Views (callable by anon & authenticated)
CREATE OR REPLACE FUNCTION public.tafra_increment_episode_views(p_episode_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_views integer;
BEGIN
  UPDATE public.tafra_episodes
  SET views_count = views_count + 1
  WHERE id = p_episode_id
    AND status = 'published'
  RETURNING views_count INTO v_views;

  RETURN COALESCE(v_views, 0);
END;
$$;

-- 12. Safe RPC: Toggle Episode Like (authenticated users only)
CREATE OR REPLACE FUNCTION public.tafra_toggle_episode_like(p_episode_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_liked boolean;
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tafra_episodes
    WHERE id = p_episode_id AND status = 'published'
  ) THEN
    RAISE EXCEPTION 'Episode not found';
  END IF;

  INSERT INTO public.tafra_user_episode_activity (user_id, episode_id, is_liked)
  VALUES (v_uid, p_episode_id, true)
  ON CONFLICT (user_id, episode_id)
  DO UPDATE SET is_liked = NOT public.tafra_user_episode_activity.is_liked,
                updated_at = now()
  RETURNING is_liked INTO v_liked;

  UPDATE public.tafra_episodes
  SET likes_count = GREATEST(0, likes_count + CASE WHEN v_liked THEN 1 ELSE -1 END)
  WHERE id = p_episode_id
  RETURNING likes_count INTO v_count;

  RETURN jsonb_build_object('liked', v_liked, 'likes_count', COALESCE(v_count, 0));
END;
$$;

-- 13. Non-Blocking Auth Signup Trigger (Isolated with EXCEPTION guard)
CREATE OR REPLACE FUNCTION public.tafra_handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    INSERT INTO public.tafra_user_profiles (id, full_name, email, phone, age)
    VALUES (
      NEW.id,
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(COALESCE(NEW.email, ''), '@', 1), 'مستخدم'),
      COALESCE(NEW.email, ''),
      COALESCE(NEW.raw_user_meta_data->>'phone', ''),
      CASE
        WHEN (NEW.raw_user_meta_data->>'age') ~ '^[0-9]+$'
          AND (NEW.raw_user_meta_data->>'age')::integer BETWEEN 10 AND 100
        THEN (NEW.raw_user_meta_data->>'age')::integer
        ELSE NULL
      END
    )
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    -- Never block auth signups belonging to other apps sharing this project
    RETURN NEW;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_tafra ON auth.users;
CREATE TRIGGER on_auth_user_created_tafra
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.tafra_handle_new_auth_user();

-- 14. Enable Row Level Security (RLS) on ALL Tafra Tables
ALTER TABLE public.tafra_admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tafra_user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tafra_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tafra_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tafra_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tafra_site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tafra_episode_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tafra_user_episode_activity ENABLE ROW LEVEL SECURITY;

-- 15. RLS Policies

-- tafra_admin_profiles: SELECT self or admin ONLY. ZERO write policies for non-admins.
DROP POLICY IF EXISTS tafra_admin_profiles_select ON public.tafra_admin_profiles;
CREATE POLICY tafra_admin_profiles_select
  ON public.tafra_admin_profiles FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id OR public.tafra_is_admin());

-- tafra_user_profiles
DROP POLICY IF EXISTS tafra_user_profiles_select ON public.tafra_user_profiles;
CREATE POLICY tafra_user_profiles_select
  ON public.tafra_user_profiles FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id OR public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_user_profiles_insert_self ON public.tafra_user_profiles;
CREATE POLICY tafra_user_profiles_insert_self
  ON public.tafra_user_profiles FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = id AND status = 'active');

DROP POLICY IF EXISTS tafra_user_profiles_update_self ON public.tafra_user_profiles;
CREATE POLICY tafra_user_profiles_update_self
  ON public.tafra_user_profiles FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id AND status = 'active');

DROP POLICY IF EXISTS tafra_user_profiles_admin_update ON public.tafra_user_profiles;
CREATE POLICY tafra_user_profiles_admin_update
  ON public.tafra_user_profiles FOR UPDATE
  TO authenticated
  USING (public.tafra_is_admin())
  WITH CHECK (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_user_profiles_admin_delete ON public.tafra_user_profiles;
CREATE POLICY tafra_user_profiles_admin_delete
  ON public.tafra_user_profiles FOR DELETE
  TO authenticated
  USING (public.tafra_is_admin());

-- tafra_episodes
DROP POLICY IF EXISTS tafra_episodes_public_select ON public.tafra_episodes;
DROP POLICY IF EXISTS tafra_episodes_anon_select ON public.tafra_episodes;
DROP POLICY IF EXISTS tafra_episodes_auth_select ON public.tafra_episodes;
CREATE POLICY tafra_episodes_anon_select
  ON public.tafra_episodes FOR SELECT
  TO anon
  USING (status = 'published');
CREATE POLICY tafra_episodes_auth_select
  ON public.tafra_episodes FOR SELECT
  TO authenticated
  USING (status = 'published' OR public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_episodes_admin_insert ON public.tafra_episodes;
CREATE POLICY tafra_episodes_admin_insert
  ON public.tafra_episodes FOR INSERT
  TO authenticated
  WITH CHECK (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_episodes_admin_update ON public.tafra_episodes;
CREATE POLICY tafra_episodes_admin_update
  ON public.tafra_episodes FOR UPDATE
  TO authenticated
  USING (public.tafra_is_admin())
  WITH CHECK (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_episodes_admin_delete ON public.tafra_episodes;
CREATE POLICY tafra_episodes_admin_delete
  ON public.tafra_episodes FOR DELETE
  TO authenticated
  USING (public.tafra_is_admin());

-- tafra_partners
DROP POLICY IF EXISTS tafra_partners_public_select ON public.tafra_partners;
DROP POLICY IF EXISTS tafra_partners_anon_select ON public.tafra_partners;
DROP POLICY IF EXISTS tafra_partners_auth_select ON public.tafra_partners;
CREATE POLICY tafra_partners_anon_select
  ON public.tafra_partners FOR SELECT
  TO anon
  USING (is_active = true);
CREATE POLICY tafra_partners_auth_select
  ON public.tafra_partners FOR SELECT
  TO authenticated
  USING (is_active = true OR public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_partners_admin_insert ON public.tafra_partners;
CREATE POLICY tafra_partners_admin_insert
  ON public.tafra_partners FOR INSERT
  TO authenticated
  WITH CHECK (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_partners_admin_update ON public.tafra_partners;
CREATE POLICY tafra_partners_admin_update
  ON public.tafra_partners FOR UPDATE
  TO authenticated
  USING (public.tafra_is_admin())
  WITH CHECK (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_partners_admin_delete ON public.tafra_partners;
CREATE POLICY tafra_partners_admin_delete
  ON public.tafra_partners FOR DELETE
  TO authenticated
  USING (public.tafra_is_admin());

-- tafra_submissions: INSERT-only for public; SELECT/UPDATE/DELETE admin-only
DROP POLICY IF EXISTS tafra_submissions_public_insert ON public.tafra_submissions;
CREATE POLICY tafra_submissions_public_insert
  ON public.tafra_submissions FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'new'
    AND (
      length(trim(COALESCE(name, ''))) > 0
      OR length(trim(COALESCE(email, ''))) > 0
    )
  );

DROP POLICY IF EXISTS tafra_submissions_admin_select ON public.tafra_submissions;
CREATE POLICY tafra_submissions_admin_select
  ON public.tafra_submissions FOR SELECT
  TO authenticated
  USING (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_submissions_admin_update ON public.tafra_submissions;
CREATE POLICY tafra_submissions_admin_update
  ON public.tafra_submissions FOR UPDATE
  TO authenticated
  USING (public.tafra_is_admin())
  WITH CHECK (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_submissions_admin_delete ON public.tafra_submissions;
CREATE POLICY tafra_submissions_admin_delete
  ON public.tafra_submissions FOR DELETE
  TO authenticated
  USING (public.tafra_is_admin());

-- tafra_site_settings
DROP POLICY IF EXISTS tafra_site_settings_public_select ON public.tafra_site_settings;
CREATE POLICY tafra_site_settings_public_select
  ON public.tafra_site_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS tafra_site_settings_admin_insert ON public.tafra_site_settings;
CREATE POLICY tafra_site_settings_admin_insert
  ON public.tafra_site_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_site_settings_admin_update ON public.tafra_site_settings;
CREATE POLICY tafra_site_settings_admin_update
  ON public.tafra_site_settings FOR UPDATE
  TO authenticated
  USING (public.tafra_is_admin())
  WITH CHECK (public.tafra_is_admin());

-- tafra_episode_comments
DROP POLICY IF EXISTS tafra_comments_public_select ON public.tafra_episode_comments;
DROP POLICY IF EXISTS tafra_comments_anon_select ON public.tafra_episode_comments;
DROP POLICY IF EXISTS tafra_comments_auth_select ON public.tafra_episode_comments;
CREATE POLICY tafra_comments_anon_select
  ON public.tafra_episode_comments FOR SELECT
  TO anon
  USING (status = 'approved');
CREATE POLICY tafra_comments_auth_select
  ON public.tafra_episode_comments FOR SELECT
  TO authenticated
  USING (status = 'approved' OR public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_comments_auth_insert ON public.tafra_episode_comments;
CREATE POLICY tafra_comments_auth_insert
  ON public.tafra_episode_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND status = 'approved'
    AND length(trim(content)) > 0
  );

DROP POLICY IF EXISTS tafra_comments_admin_update ON public.tafra_episode_comments;
CREATE POLICY tafra_comments_admin_update
  ON public.tafra_episode_comments FOR UPDATE
  TO authenticated
  USING (public.tafra_is_admin())
  WITH CHECK (public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_comments_delete ON public.tafra_episode_comments;
CREATE POLICY tafra_comments_delete
  ON public.tafra_episode_comments FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id OR public.tafra_is_admin());

-- tafra_user_episode_activity
DROP POLICY IF EXISTS tafra_activity_select ON public.tafra_user_episode_activity;
CREATE POLICY tafra_activity_select
  ON public.tafra_user_episode_activity FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id OR public.tafra_is_admin());

DROP POLICY IF EXISTS tafra_activity_insert ON public.tafra_user_episode_activity;
CREATE POLICY tafra_activity_insert
  ON public.tafra_user_episode_activity FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS tafra_activity_update ON public.tafra_user_episode_activity;
CREATE POLICY tafra_activity_update
  ON public.tafra_user_episode_activity FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS tafra_activity_delete ON public.tafra_user_episode_activity;
CREATE POLICY tafra_activity_delete
  ON public.tafra_user_episode_activity FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- 16. Explicit Data API GRANTs
GRANT USAGE ON SCHEMA public TO anon, authenticated;
REVOKE ALL ON TABLE public.tafra_admin_profiles FROM anon;
REVOKE ALL ON TABLE public.tafra_user_profiles FROM anon;
REVOKE ALL ON TABLE public.tafra_user_episode_activity FROM anon;
REVOKE ALL ON TABLE public.tafra_submissions FROM anon;
GRANT SELECT ON public.tafra_episodes, public.tafra_partners, public.tafra_site_settings, public.tafra_episode_comments TO anon;
GRANT INSERT ON public.tafra_submissions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tafra_episodes, public.tafra_partners, public.tafra_site_settings, public.tafra_episode_comments, public.tafra_user_profiles, public.tafra_user_episode_activity TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.tafra_submissions TO authenticated;
GRANT SELECT ON public.tafra_admin_profiles TO authenticated;

REVOKE EXECUTE ON FUNCTION public.tafra_set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.tafra_handle_new_auth_user() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.tafra_is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tafra_is_admin() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.tafra_increment_episode_views(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tafra_increment_episode_views(uuid) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.tafra_toggle_episode_like(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tafra_toggle_episode_like(uuid) TO authenticated;

-- 17. Isolated Storage Buckets (public-read / admin-write)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('tafra-episode-thumbnails', 'tafra-episode-thumbnails', true, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/gif','image/avif']),
  ('tafra-partner-logos', 'tafra-partner-logos', true, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/svg+xml','image/avif'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS tafra_storage_public_read ON storage.objects;
CREATE POLICY tafra_storage_public_read
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('tafra-episode-thumbnails', 'tafra-partner-logos'));

DROP POLICY IF EXISTS tafra_storage_admin_insert ON storage.objects;
CREATE POLICY tafra_storage_admin_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('tafra-episode-thumbnails', 'tafra-partner-logos')
    AND public.tafra_is_admin()
  );

DROP POLICY IF EXISTS tafra_storage_admin_update ON storage.objects;
CREATE POLICY tafra_storage_admin_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('tafra-episode-thumbnails', 'tafra-partner-logos')
    AND public.tafra_is_admin()
  )
  WITH CHECK (
    bucket_id IN ('tafra-episode-thumbnails', 'tafra-partner-logos')
    AND public.tafra_is_admin()
  );

DROP POLICY IF EXISTS tafra_storage_admin_delete ON storage.objects;
CREATE POLICY tafra_storage_admin_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('tafra-episode-thumbnails', 'tafra-partner-logos')
    AND public.tafra_is_admin()
  );

-- 18. Seed Data (Idempotent)
INSERT INTO public.tafra_site_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tafra_episodes (
  title, slug, description, host_name, guest_name, guest_role, guest_bio,
  category, video_url, audio_url, thumbnail_url, duration, episode_number,
  status, is_featured, views_count, likes_count, published_at
)
VALUES
  (
    'كيف تبني مشروعاً تقنياً يبدأ من فكرة بسيطة ويصل لآلاف المستخدمين؟',
    'building-a-tech-startup-from-scratch',
    'في أولى حلقات بودكاست طَفْرة، نغوص في الكواليس الحقيقية لبناء منتج تقني عربي من الصفر، وكيف تتحول الفكرة الصغيرة إلى شركة مؤثرة رغم محدودية الموارد والتحديات الأولى.',
    'فريق طَفْرة',
    'كريم المنصوري',
    'مؤسس ومطور برمجيات',
    'رائد أعمال تقني شاب ساهم في إطلاق منصات رقمية تخدم آلاف الطلاب والمطورين في العالم العربي.',
    'ريادة الأعمال',
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    '',
    'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=1200&q=80',
    '42:15',
    1,
    'published',
    true,
    1240,
    185,
    now() - interval '14 days'
  ),
  (
    'من شغف الفيزياء إلى منصة التتويج الدولية',
    'from-curiosity-to-international-olympiad',
    'رحلة ملهمة مع أحد الشباب المتميزين في العلوم حول كيفية تنظيم الوقت، التغلب على الفشل في التجارب الأولى، والاستعداد للبطولات العلمية الدولية بنفسية واثقة.',
    'فريق طَفْرة',
    'ندى الشافعي',
    'حاصلة على ميدالية علمية دولية',
    'طالبة باحثة شغوفة بالفيزياء والابتكار العلمي، مثّلت بلدها في مسابقات علمية عالمية.',
    'قصص النجاح',
    'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    '',
    'https://images.unsplash.com/photo-1478737270239-2f02b77fc618?auto=format&fit=crop&w=1200&q=80',
    '36:40',
    2,
    'published',
    false,
    890,
    142,
    now() - interval '7 days'
  ),
  (
    'صناعة المحتوى الهادف: كيف تصنع أثراً حقيقياً وسط الضجيج؟',
    'meaningful-content-creation',
    'حوار صريح حول الفرق بين الترند المؤقت والمحتوى الذي يعيش طويلاً، وكيف يستطيع أي مبدع في أي عمر أن يبني مجتمعاً وفياً يؤمن برسالته.',
    'فريق طَفْرة',
    'عمر عبدالرحمن',
    'صانع محتوى ومخرج إبداعي',
    'مبدع بصري متخصص في تبسيط القصص والأفكار الملهمة وتحويلها لتجارب مرئية مؤثرة.',
    'الإبداع',
    '',
    '',
    'https://images.unsplash.com/photo-1589903308904-1010c2294adc?auto=format&fit=crop&w=1200&q=80',
    '39:10',
    3,
    'published',
    false,
    645,
    98,
    now() - interval '2 days'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.tafra_partners (name, logo_url, website_url, description, tier, display_order, is_active)
SELECT v.name, v.logo_url, v.website_url, v.description, v.tier, v.display_order, v.is_active
FROM (
  VALUES
    (
      'استوديو الموجة الإبداعي',
      '',
      'https://example.com',
      'شريك الإنتاج الصوتي والمرئي الداعم لحلقات بودكاست طَفْرة.',
      'strategic',
      1,
      true
    ),
    (
      'مجتمع صُنّاع الأثر',
      '',
      'https://example.com',
      'شريك مجتمعي يساهم في اكتشاف وترشيح القصص الاستثنائية في كل حلقة.',
      'media',
      2,
      true
    )
) AS v(name, logo_url, website_url, description, tier, display_order, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.tafra_partners);

-- =============================================================================
-- First Admin Provisioning (Run manually in Supabase SQL Editor after signing up)
-- =============================================================================
-- INSERT INTO public.tafra_admin_profiles (id, full_name, email, role)
-- SELECT id, COALESCE(raw_user_meta_data->>'full_name', 'مدير طَفْرة'), email, 'super_admin'
-- FROM auth.users
-- WHERE email = 'YOUR_EMAIL_HERE'
-- ON CONFLICT (id) DO UPDATE SET role = 'super_admin';
