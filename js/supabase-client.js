// =============================================================================
// Tafra (طَفْرة) Podcast Platform — Supabase Client & Shared Helpers
// =============================================================================
(function () {
  const cfg = window.TAFRA_CONFIG;
  if (!cfg || !window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('[Tafra] Supabase SDK or config missing.');
    return;
  }

  window.tafraSupabase = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'tafra_supabase_auth_v1',
    },
  });

  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (/^(https?:\/\/|\/|assets\/|\.\/)/i.test(raw)) return raw;
    return '';
  }

  function extractYouTubeId(url) {
    const value = String(url || '').trim();
    if (!value) return '';
    const match = value.match(
      /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i
    );
    return match ? match[1] : '';
  }

  function getYouTubeThumb(url) {
    const id = extractYouTubeId(url);
    return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : '';
  }

  function extractDriveId(url) {
    const value = String(url || '').trim();
    if (!/drive\.google\.com/i.test(value)) return '';
    return (
      value.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i)?.[1] ||
      value.match(/[?&]id=([^&#]+)/i)?.[1] ||
      ''
    );
  }

  function normalizeImageUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    const driveId = extractDriveId(raw);
    if (driveId) return `https://drive.google.com/uc?export=view&id=${driveId}`;
    return safeUrl(raw);
  }

  function buildPlayerHtml(episode) {
    const videoUrl = String(episode?.video_url || '').trim();
    const audioUrl = String(episode?.audio_url || '').trim();
    const cover = normalizeImageUrl(episode?.thumbnail_url || '');
    const title = esc(episode?.title || 'حلقة طَفْرة');

    if (videoUrl) {
      const ytId = extractYouTubeId(videoUrl);
      if (ytId) {
        return `<iframe src="https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1" title="${title}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
      }
      const driveId = extractDriveId(videoUrl);
      if (driveId) {
        return `<iframe src="https://drive.google.com/file/d/${driveId}/preview" title="${title}" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe>`;
      }
      const cleanVideo = safeUrl(videoUrl);
      if (cleanVideo) {
        return `<video controls playsinline preload="metadata" ${cover ? `poster="${esc(cover)}"` : ''} src="${esc(cleanVideo)}"></video>`;
      }
    }

    if (audioUrl) {
      const cleanAudio = safeUrl(audioUrl);
      if (cleanAudio) {
        return `
          <div class="tafra-audio-stage">
            ${cover ? `<img src="${esc(cover)}" alt="${title}" class="tafra-audio-cover" />` : `<img src="assets/logo-mark.png" alt="طَفْرة" class="tafra-audio-logo" />`}
            <div class="tafra-audio-overlay">
              <span class="tafra-audio-badge">استماع صوتي</span>
              <audio controls preload="metadata" src="${esc(cleanAudio)}" style="width:100%;max-width:640px;"></audio>
            </div>
          </div>
        `;
      }
    }

    if (cover) {
      return `
        <div class="public-podcast-empty" style="position:relative;">
          <img src="${esc(cover)}" alt="${title}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.42;" />
          <div style="position:relative;z-index:2;text-align:center;padding:24px;">
            <div style="font-size:18px;font-weight:800;color:#fff;margin-bottom:6px;">الحلقة قيد التجهيز</div>
            <div style="font-size:13px;color:#cbd5e1;">سيتم إضافة رابط الفيديو أو الصوت قريبًا.</div>
          </div>
        </div>
      `;
    }

    return `<div class="public-podcast-empty"><div style="text-align:center;padding:24px;"><img src="assets/logo-mark.png" alt="طَفْرة" style="height:48px;margin:0 auto 12px;opacity:0.9;" /><div>لا يوجد ملف وسائط مضاف لهذه الحلقة بعد.</div></div></div>`;
  }

  function slugify(text) {
    const raw = String(text || '')
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const base = raw || 'episode';
    return `${base.slice(0, 60)}-${Date.now().toString(36)}`;
  }

  function formatNumberAr(num) {
    const n = Number(num) || 0;
    return n.toLocaleString('en-US');
  }

  function formatDateAr(iso) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(iso));
    } catch {
      return String(iso).slice(0, 10);
    }
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  async function uploadImageToBucket(bucket, file, folder = 'uploads') {
    if (!file) throw new Error('لم يتم اختيار ملف.');
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.');
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
      throw new Error('صيغة الملف غير مدعومة. اختر صورة (PNG, JPG, WebP, SVG).');
    }
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error } = await window.tafraSupabase.storage
      .from(bucket)
      .upload(path, file, { cacheControl: '3600', upsert: false });

    if (error) throw error;

    const { data } = window.tafraSupabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  function translateAuthError(err) {
    const msg = String(err?.message || err || '').toLowerCase();
    if (msg.includes('invalid login credentials')) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    if (msg.includes('email not confirmed')) return 'يجب تأكيد بريدك الإلكتروني أولاً من الرسالة المرسلة إليك قبل تسجيل الدخول.';
    if (msg.includes('user already registered') || msg.includes('already exists')) return 'هذا البريد الإلكتروني مسجل بالفعل.';
    if (msg.includes('password should be at least')) return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
    if (msg.includes('rate limit') || msg.includes('too many requests')) return 'محاولات كثيرة متتالية. انتظر قليلاً ثم حاول مجددًا.';
    if (msg.includes('invalid email') || msg.includes('unable to validate email')) return 'صيغة البريد الإلكتروني غير صحيحة.';
    if (msg.includes('network') || msg.includes('fetch')) return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.';
    return err?.message || 'حدث خطأ غير متوقع. حاول مرة أخرى.';
  }

  function getInitials(name) {
    const parts = String(name || 'ط').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'ط';
    return parts.slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  }

  window.TafraUtils = {
    esc,
    safeUrl,
    extractYouTubeId,
    getYouTubeThumb,
    extractDriveId,
    normalizeImageUrl,
    buildPlayerHtml,
    slugify,
    formatNumberAr,
    formatDateAr,
    isValidEmail,
    uploadImageToBucket,
    translateAuthError,
    getInitials,
  };

  window.TafraAuthHelper = {
    async getSession() {
      const { data, error } = await window.tafraSupabase.auth.getSession();
      if (error) return null;
      return data?.session || null;
    },
    async getCurrentUser() {
      const session = await this.getSession();
      return session?.user || null;
    },
    async getAdminProfile(userId) {
      if (!userId) return null;
      const { data, error } = await window.tafraSupabase
        .from(cfg.TABLES.ADMIN_PROFILES)
        .select('id, full_name, email, role, created_at')
        .eq('id', userId)
        .maybeSingle();
      if (error || !data) return null;
      return data;
    },
    async isCurrentUserAdmin() {
      const user = await this.getCurrentUser();
      if (!user) return false;
      const admin = await this.getAdminProfile(user.id);
      return Boolean(admin);
    },
    async signOut() {
      await window.tafraSupabase.auth.signOut();
    },
  };
})();
