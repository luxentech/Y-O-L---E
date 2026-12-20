// =============================================================================
// Tafra (طَفْرة) Podcast Platform — Dynamic Landing Page (index.html)
// Publicly browsable episodes/partners; login optional (comments/likes/saves).
// =============================================================================
(function () {
  const sb = window.tafraSupabase;
  const cfg = window.TAFRA_CONFIG;
  const utils = window.TafraUtils;
  const auth = window.TafraAuthHelper;

  if (!sb || !cfg || !utils) return;

  const state = {
    user: null,
    profile: null,
    isAdmin: false,
    episodes: [],
    partners: [],
    settings: null,
    savedIds: new Set(),
    likedIds: new Set(),
    watchedIds: new Set(),
    activeEpisodeId: null,
    searchQuery: '',
    selectedCategory: 'all',
    sortBy: 'newest',
  };

  // ---------------------------------------------------------------------------
  // Toast Helper
  // ---------------------------------------------------------------------------
  let toastTimeout;
  function triggerFeedback(msg, isError = false) {
    const toast = document.getElementById('lightToast');
    const text = document.getElementById('lightToastText');
    const dot = document.getElementById('lightToastDot');
    if (!toast || !text) return;
    text.textContent = msg;
    if (dot) {
      dot.style.background = isError
        ? 'linear-gradient(135deg, #ef4444, #f97316)'
        : 'linear-gradient(135deg, #00A896, #1677FF)';
    }
    toast.classList.remove('opacity-0', 'translate-y-4');
    toast.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toast.classList.remove('opacity-100', 'translate-y-0');
      toast.classList.add('opacity-0', 'translate-y-4');
    }, 3400);
  }
  window.triggerFeedback = triggerFeedback;

  // ---------------------------------------------------------------------------
  // Mobile Menu Toggle
  // ---------------------------------------------------------------------------
  const mobileToggle = document.getElementById('mobileToggle');
  const mobileMenu = document.getElementById('mobileMenu');
  const iconBars = document.getElementById('iconBars');
  const iconClose = document.getElementById('iconClose');

  if (mobileToggle && mobileMenu && iconBars && iconClose) {
    mobileToggle.addEventListener('click', () => {
      const willOpen = mobileMenu.classList.contains('hidden');
      mobileMenu.classList.toggle('hidden', !willOpen);
      iconBars.classList.toggle('hidden', willOpen);
      iconClose.classList.toggle('hidden', !willOpen);
    });
    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileMenu.classList.add('hidden');
        iconBars.classList.remove('hidden');
        iconClose.classList.add('hidden');
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Modal Scroll Lock Helper
  // ---------------------------------------------------------------------------
  function lockScroll(lock) {
    document.body.style.overflow = lock ? 'hidden' : '';
  }

  function showModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hidden');
    el.classList.add('flex');
    lockScroll(true);
  }

  function hideModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('hidden');
    el.classList.remove('flex');
    lockScroll(false);
  }

  // ---------------------------------------------------------------------------
  // Auth UI Sync (Optional Login)
  // ---------------------------------------------------------------------------
  async function syncAuthState() {
    state.user = await auth.getCurrentUser();
    state.profile = null;
    state.isAdmin = false;
    state.savedIds = new Set();
    state.likedIds = new Set();
    state.watchedIds = new Set();

    if (state.user) {
      const [profileRes, adminProfile, activityRes] = await Promise.all([
        sb
          .from(cfg.TABLES.USER_PROFILES)
          .select('id, full_name, email, phone, age, status')
          .eq('id', state.user.id)
          .maybeSingle(),
        auth.getAdminProfile(state.user.id),
        sb
          .from(cfg.TABLES.ACTIVITY)
          .select('episode_id, is_saved, is_liked, watched_at')
          .eq('user_id', state.user.id),
      ]);

      state.profile = profileRes?.data || null;
      if (state.profile?.status === 'disabled') {
        await auth.signOut();
        state.user = null;
        state.profile = null;
        triggerFeedback('تم تعطيل هذا الحساب من قِبل الإدارة.', true);
      } else {
        state.isAdmin = Boolean(adminProfile);
        (activityRes?.data || []).forEach((row) => {
          if (row.is_saved) state.savedIds.add(row.episode_id);
          if (row.is_liked) state.likedIds.add(row.episode_id);
          if (row.watched_at) state.watchedIds.add(row.episode_id);
        });
      }
    }

    const guestActions = document.getElementById('guestActions');
    const profileMenu = document.getElementById('profileMenu');
    const mobileGuestActions = document.getElementById('mobileGuestActions');
    const mobileProfileActions = document.getElementById('mobileProfileActions');
    const adminNavBtn = document.getElementById('adminDashboardNavBtn');
    const mobileAdminBtn = document.getElementById('mobileAdminDashboardBtn');

    const signedIn = Boolean(state.user);
    if (guestActions) guestActions.classList.toggle('hidden', signedIn);
    if (profileMenu) profileMenu.classList.toggle('hidden', !signedIn);
    if (mobileGuestActions) mobileGuestActions.classList.toggle('hidden', signedIn);
    if (mobileProfileActions) {
      mobileProfileActions.classList.toggle('hidden', !signedIn);
      mobileProfileActions.classList.toggle('flex', signedIn);
    }
    if (adminNavBtn) adminNavBtn.classList.toggle('hidden', !state.isAdmin);
    if (mobileAdminBtn) mobileAdminBtn.classList.toggle('hidden', !state.isAdmin);

    if (signedIn) {
      const displayName =
        state.profile?.full_name ||
        state.user.user_metadata?.full_name ||
        state.user.email?.split('@')[0] ||
        'مستخدم';
      const navName = document.getElementById('profileNavName');
      const avatar = document.getElementById('profileAvatar');
      if (navName) navName.textContent = displayName;
      if (avatar) avatar.textContent = utils.getInitials(displayName);
    }

    // Re-render episode cards to update saved state indicator
    if (state.episodes.length) renderEpisodes();
  }

  window.toggleProfileMenu = function () {
    const dropdown = document.getElementById('profileDropdown');
    const button = document.getElementById('profileMenuButton');
    if (!dropdown || !button) return;
    const willOpen = dropdown.classList.contains('hidden');
    dropdown.classList.toggle('hidden', !willOpen);
    button.setAttribute('aria-expanded', String(willOpen));
  };

  function closeProfileMenu() {
    const dropdown = document.getElementById('profileDropdown');
    const button = document.getElementById('profileMenuButton');
    if (dropdown) dropdown.classList.add('hidden');
    if (button) button.setAttribute('aria-expanded', 'false');
  }

  document.addEventListener('click', (event) => {
    const menu = document.getElementById('profileMenu');
    if (menu && !menu.contains(event.target)) closeProfileMenu();
  });

  window.logoutUser = async function () {
    await auth.signOut();
    closeProfileMenu();
    await syncAuthState();
    triggerFeedback('تم تسجيل الخروج بنجاح');
  };

  // ---------------------------------------------------------------------------
  // Profile Modal
  // ---------------------------------------------------------------------------
  window.openProfileModal = function (tab = 'profile') {
    closeProfileMenu();
    if (!state.user) {
      window.location.href = 'login.html';
      return;
    }
    const nameEl = document.getElementById('profileName');
    const ageEl = document.getElementById('profileAge');
    const emailEl = document.getElementById('profileEmail');
    const phoneEl = document.getElementById('profilePhone');
    if (nameEl) nameEl.value = state.profile?.full_name || state.user.user_metadata?.full_name || '';
    if (ageEl) ageEl.value = state.profile?.age || state.user.user_metadata?.age || '';
    if (emailEl) {
      emailEl.value = state.user.email || '';
      emailEl.readOnly = true;
    }
    if (phoneEl) phoneEl.value = state.profile?.phone || state.user.user_metadata?.phone || '';

    showModal('profileModal');
    window.switchProfileTab(tab);
  };

  window.closeProfileModal = function () {
    hideModal('profileModal');
  };

  window.handleProfileBackdropClick = function (event) {
    if (event.target === document.getElementById('profileModal')) window.closeProfileModal();
  };

  window.switchProfileTab = function (tab) {
    document.querySelectorAll('[data-profile-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.profileTab === tab);
    });
    ['profile', 'watched', 'saved'].forEach((name) => {
      const panel = document.getElementById(`profileTab${name.charAt(0).toUpperCase()}${name.slice(1)}`);
      if (panel) panel.classList.toggle('hidden', name !== tab);
    });
    const titles = {
      profile: 'الملف الشخصي',
      watched: 'الحلقات التي شاهدتها',
      saved: 'الحلقات المحفوظة',
    };
    const titleEl = document.getElementById('profileModalTitle');
    if (titleEl) titleEl.textContent = titles[tab] || 'الملف الشخصي';
    if (tab === 'watched') renderProfileEpisodeList('watched');
    if (tab === 'saved') renderProfileEpisodeList('saved');
  };

  function renderProfileEpisodeList(type) {
    const list = document.getElementById(type === 'watched' ? 'watchedPodcastsList' : 'savedPodcastsList');
    if (!list) return;
    const ids = type === 'watched' ? state.watchedIds : state.savedIds;
    const matched = state.episodes.filter((ep) => ids.has(ep.id));

    if (!matched.length) {
      list.innerHTML = `<div class="profile-podcast-row justify-center text-center">${
        type === 'watched' ? 'لم تشاهد أي حلقات بعد.' : 'لا توجد حلقات محفوظة بعد.'
      }</div>`;
      return;
    }

    list.innerHTML = matched
      .map(
        (ep) => `
        <button type="button" class="profile-podcast-row w-full text-right cursor-pointer hover:border-teal-400/50 transition-colors" onclick="closeProfileModal(); enterEpisode('${ep.id}')">
          <div class="flex items-center gap-3 min-w-0">
            ${
              ep.thumbnail_url
                ? `<img src="${utils.esc(utils.normalizeImageUrl(ep.thumbnail_url))}" alt="${utils.esc(ep.title)}" class="w-14 h-10 rounded-lg object-cover shrink-0" />`
                : ''
            }
            <div class="min-w-0">
              <div class="font-extrabold text-sm text-white truncate">${utils.esc(ep.title)}</div>
              <div class="text-xs text-slate-400 truncate">${utils.esc(ep.guest_name || ep.category || '')}</div>
            </div>
          </div>
          <span class="text-xs font-bold text-teal-400 shrink-0">تشغيل ←</span>
        </button>
      `
      )
      .join('');
  }

  window.saveProfile = async function (event) {
    event.preventDefault();
    if (!state.user) return;
    const fullName = document.getElementById('profileName')?.value.trim() || '';
    const ageRaw = Number(document.getElementById('profileAge')?.value);
    const phone = document.getElementById('profilePhone')?.value.trim() || '';
    const btn = event.target.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;

    try {
      const payload = {
        id: state.user.id,
        full_name: fullName,
        email: state.user.email || '',
        phone,
        age: Number.isInteger(ageRaw) && ageRaw >= 10 && ageRaw <= 100 ? ageRaw : null,
      };
      const { error } = await sb.from(cfg.TABLES.USER_PROFILES).upsert(payload, { onConflict: 'id' });
      if (error) throw error;
      state.profile = { ...(state.profile || {}), ...payload };
      const navName = document.getElementById('profileNavName');
      const avatar = document.getElementById('profileAvatar');
      if (navName) navName.textContent = fullName;
      if (avatar) avatar.textContent = utils.getInitials(fullName);
      triggerFeedback('تم حفظ تعديلات الملف الشخصي بنجاح');
    } catch (err) {
      triggerFeedback(err?.message || 'تعذر حفظ التعديلات', true);
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  // ---------------------------------------------------------------------------
  // Site Settings Hydration
  // ---------------------------------------------------------------------------
  async function loadSiteSettings() {
    const { data, error } = await sb
      .from(cfg.TABLES.SITE_SETTINGS)
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error || !data) return;
    state.settings = data;

    if (data.site_name) {
      document.title = `${data.site_name} (${data.site_name_en || 'Tafra'}) | ${data.tagline || 'بودكاست عربي شهري'}`;
    }
    const eyebrow = document.getElementById('heroEyebrowText');
    if (eyebrow && data.hero_eyebrow) eyebrow.textContent = data.hero_eyebrow;

    const subtitle = document.getElementById('heroSubtitleText');
    if (subtitle && data.hero_subtitle) subtitle.textContent = data.hero_subtitle;

    const tagline = document.getElementById('heroTaglineText');
    if (tagline && data.tagline) tagline.textContent = data.tagline;

    const aboutText = document.getElementById('aboutMainParagraph');
    if (aboutText && data.about_text) aboutText.textContent = data.about_text;

    const visionText = document.getElementById('visionParagraph');
    if (visionText && data.vision_text) visionText.textContent = data.vision_text;

    const missionText = document.getElementById('missionParagraph');
    if (missionText && data.mission_text) missionText.textContent = data.mission_text;

    const contactEmailEl = document.getElementById('footerContactEmail');
    if (contactEmailEl && data.contact_email) {
      contactEmailEl.textContent = data.contact_email;
      contactEmailEl.href = `mailto:${data.contact_email}`;
    }

    const socialContainer = document.getElementById('footerSocialLinks');
    if (socialContainer && data.social_links) {
      const labels = {
        youtube: 'YouTube',
        spotify: 'Spotify',
        instagram: 'Instagram',
        tiktok: 'TikTok',
        facebook: 'Facebook',
        linkedin: 'LinkedIn',
      };
      const entries = Object.entries(data.social_links).filter(([, url]) => Boolean(utils.safeUrl(url)));
      if (entries.length) {
        socialContainer.innerHTML = entries
          .map(
            ([key, url]) =>
              `<a href="${utils.esc(utils.safeUrl(url))}" target="_blank" rel="noopener noreferrer" class="tafra-social-pill">${utils.esc(
                labels[key] || key
              )}</a>`
          )
          .join('');
      } else {
        socialContainer.innerHTML = '';
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Episodes Hydration + Search / Category Filter / Sort
  // ---------------------------------------------------------------------------
  function renderEpisodeSkeletons() {
    const grid = document.getElementById('podcastGrid');
    if (!grid) return;
    grid.innerHTML = Array.from({ length: 3 })
      .map(
        () => `
        <div class="podcast-card tafra-skeleton-card" aria-hidden="true">
          <div class="tafra-skeleton-box" style="height:210px;"></div>
          <div class="p-5 space-y-3">
            <div class="tafra-skeleton-box" style="height:14px;width:35%;border-radius:999px;"></div>
            <div class="tafra-skeleton-box" style="height:20px;width:88%;border-radius:8px;"></div>
            <div class="tafra-skeleton-box" style="height:14px;width:60%;border-radius:8px;"></div>
            <div class="tafra-skeleton-box" style="height:44px;width:100%;border-radius:999px;margin-top:16px;"></div>
          </div>
        </div>
      `
      )
      .join('');
  }

  async function loadEpisodes() {
    renderEpisodeSkeletons();
    const { data, error } = await sb
      .from(cfg.TABLES.EPISODES)
      .select('*')
      .eq('status', 'published')
      .order('is_featured', { ascending: false })
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[Tafra] Error loading episodes:', error);
      const grid = document.getElementById('podcastGrid');
      if (grid) {
        grid.innerHTML = `
          <div class="podcasts-empty md:col-span-2 lg:col-span-3">
            <p>تعذر تحميل الحلقات حاليًا. حاول تحديث الصفحة بعد لحظات.</p>
          </div>`;
      }
      return;
    }

    state.episodes = data || [];
    populateCategoryFilter();
    renderEpisodes();
  }

  function populateCategoryFilter() {
    const select = document.getElementById('episodeCategoryFilter');
    if (!select) return;
    const dynamicCats = new Set(state.episodes.map((ep) => ep.category).filter(Boolean));
    const cats = Array.from(new Set([...dynamicCats]));
    select.innerHTML =
      `<option value="all">كل التصنيفات</option>` +
      cats.map((c) => `<option value="${utils.esc(c)}">${utils.esc(c)}</option>`).join('');
    select.value = state.selectedCategory;
  }

  function getFilteredEpisodes() {
    const q = state.searchQuery.trim().toLowerCase();
    let list = state.episodes.filter((ep) => {
      if (state.selectedCategory !== 'all' && ep.category !== state.selectedCategory) return false;
      if (!q) return true;
      const hay = `${ep.title || ''} ${ep.description || ''} ${ep.guest_name || ''} ${ep.guest_role || ''} ${ep.category || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (state.sortBy === 'views') {
      list = [...list].sort((a, b) => (Number(b.views_count) || 0) - (Number(a.views_count) || 0));
    } else if (state.sortBy === 'likes') {
      list = [...list].sort((a, b) => (Number(b.likes_count) || 0) - (Number(a.likes_count) || 0));
    } else {
      list = [...list].sort((a, b) => {
        if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
        return new Date(b.published_at || b.created_at) - new Date(a.published_at || a.created_at);
      });
    }
    return list;
  }

  function createEpisodeCard(ep) {
    const cover = utils.normalizeImageUrl(ep.thumbnail_url || utils.getYouTubeThumb(ep.video_url));
    const isSaved = state.savedIds.has(ep.id);
    const epNumBadge = ep.episode_number ? `<span class="tafra-ep-num">حلقة #${ep.episode_number}</span>` : '';
    const featuredBadge = ep.is_featured ? `<span class="tafra-featured-badge">مميزة</span>` : '';
    const guestLabel = ep.guest_name
      ? `${utils.esc(ep.guest_name)}${ep.guest_role ? ` <span class="text-slate-400 font-normal">— ${utils.esc(ep.guest_role)}</span>` : ''}`
      : utils.esc(ep.host_name || 'فريق طَفْرة');

    return `
      <article class="podcast-card flex flex-col">
        <div class="podcast-cover cursor-pointer" onclick="enterEpisode('${ep.id}')">
          ${
            cover
              ? `<img src="${utils.esc(cover)}" alt="${utils.esc(ep.title)}" loading="lazy" />`
              : `<div class="w-full h-full flex items-center justify-center bg-[#0b1628]"><img src="assets/logo-mark.png" alt="طَفْرة" style="height:46px;opacity:0.85;" /></div>`
          }
          <div class="tafra-cover-badges">
            ${featuredBadge}
            ${epNumBadge}
          </div>
          <span class="podcast-duration">${utils.esc(ep.duration || '00:00')}</span>
        </div>
        <div class="p-5 flex-1 flex flex-col justify-between" dir="rtl">
          <div>
            <div class="flex items-center justify-between gap-2 mb-2.5">
              <span class="tafra-cat-pill">${utils.esc(ep.category || 'قصص النجاح')}</span>
              <span class="text-[11px] text-slate-400 font-semibold">${utils.formatDateAr(ep.published_at || ep.created_at)}</span>
            </div>
            <h3 class="text-lg font-extrabold text-white leading-snug mb-2 cursor-pointer hover:text-teal-300 transition-colors" onclick="enterEpisode('${ep.id}')">${utils.esc(ep.title)}</h3>
            <p class="text-sm text-slate-300 font-bold mb-4 line-clamp-2">
              <span class="text-teal-400">الضيف:</span>
              ${guestLabel}
            </p>
          </div>
          <div>
            <div class="flex items-center justify-between gap-3 mb-4 text-slate-300">
              <span class="inline-flex items-center gap-1.5 text-xs font-bold" title="الإعجابات">
                <svg class="w-4 h-4 text-accentOrange" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
                ${utils.formatNumberAr(ep.likes_count)}
              </span>
              <span class="inline-flex items-center gap-1.5 text-xs font-bold" title="المشاهدات">
                <svg class="w-4 h-4 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/>
                  <circle cx="12" cy="12" r="3" stroke-width="2"/>
                </svg>
                ${utils.formatNumberAr(ep.views_count)}
              </span>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" class="podcast-entry flex-1" onclick="enterEpisode('${ep.id}')">
                استمع للحلقة
              </button>
              <button type="button" onclick="shareEpisode('${ep.id}')" class="podcast-save-btn" title="مشاركة الحلقة" aria-label="مشاركة الحلقة">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12s-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>
              </button>
              <button type="button" onclick="toggleSavedEpisode('${ep.id}')" class="podcast-save-btn ${isSaved ? 'is-saved' : ''}" title="${isSaved ? 'إزالة من المحفوظة' : 'حفظ الحلقة'}" aria-label="حفظ الحلقة">
                <svg class="w-4 h-4" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-4-7 4V5z"/></svg>
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderEpisodes() {
    const grid = document.getElementById('podcastGrid');
    const allGrid = document.getElementById('allPodcastsGrid');
    const showMore = document.getElementById('showMoreWrapper');
    const countLabel = document.getElementById('episodesResultCount');
    const filtered = getFilteredEpisodes();

    if (countLabel) {
      countLabel.textContent = state.episodes.length ? `${filtered.length} حلقة` : '';
    }

    if (grid) {
      grid.innerHTML = filtered.length
        ? filtered.slice(0, 6).map(createEpisodeCard).join('')
        : `
          <div class="podcasts-empty md:col-span-2 lg:col-span-3">
            <span class="podcasts-empty-icon" aria-hidden="true">
              <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 9v6m4-8v10m4-13v16m4-13v10m4-8v6"/>
              </svg>
            </span>
            <p>${state.episodes.length ? 'لا توجد حلقات مطابقة لبحثك حاليًا.' : 'قريبًا.. أولى حلقات بودكاست طَفْرة في الطريق!'}</p>
          </div>`;
    }
    if (allGrid) {
      allGrid.innerHTML = filtered.map(createEpisodeCard).join('');
    }
    if (showMore) {
      showMore.classList.toggle('hidden', filtered.length <= 6);
      showMore.classList.toggle('flex', filtered.length > 6);
    }
  }

  window.filterByTopic = function (category) {
    state.selectedCategory = category;
    const select = document.getElementById('episodeCategoryFilter');
    if (select) {
      const exists = [...select.options].some((o) => o.value === category);
      if (exists) {
        select.value = category;
      } else {
        state.selectedCategory = 'all';
        state.searchQuery = category;
        const searchEl = document.getElementById('episodeSearchInput');
        if (searchEl) searchEl.value = category;
      }
    }
    renderEpisodes();
    document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' });
  };

  window.openPodcastsModal = function () {
    showModal('podcastsModal');
  };
  window.closePodcastsModal = function () {
    hideModal('podcastsModal');
  };
  window.handlePodcastsBackdropClick = function (event) {
    if (event.target === document.getElementById('podcastsModal')) window.closePodcastsModal();
  };

  // Search / Category / Sort listeners
  document.getElementById('episodeSearchInput')?.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderEpisodes();
  });
  document.getElementById('episodeCategoryFilter')?.addEventListener('change', (e) => {
    state.selectedCategory = e.target.value;
    renderEpisodes();
  });
  document.getElementById('episodeSortSelect')?.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderEpisodes();
  });

  // ---------------------------------------------------------------------------
  // Save / Share / Like / Watch (Episodes)
  // ---------------------------------------------------------------------------
  window.toggleSavedEpisode = async function (episodeId) {
    if (!state.user) {
      triggerFeedback('سجّل دخولك أولاً لحفظ الحلقات في قائمتك.');
      setTimeout(() => (window.location.href = 'login.html'), 900);
      return;
    }
    const willSave = !state.savedIds.has(episodeId);
    try {
      const { error } = await sb.from(cfg.TABLES.ACTIVITY).upsert(
        {
          user_id: state.user.id,
          episode_id: episodeId,
          is_saved: willSave,
        },
        { onConflict: 'user_id,episode_id' }
      );
      if (error) throw error;
      if (willSave) state.savedIds.add(episodeId);
      else state.savedIds.delete(episodeId);
      renderEpisodes();
      updatePlayerActionButtons();
      triggerFeedback(willSave ? 'تم حفظ الحلقة في قائمتك' : 'تمت إزالة الحلقة من المحفوظة');
    } catch (err) {
      triggerFeedback('تعذر تحديث المحفوظات.', true);
    }
  };

  window.shareEpisode = async function (episodeId) {
    const ep = state.episodes.find((item) => item.id === episodeId);
    const url = `${window.location.origin}${window.location.pathname}?ep=${encodeURIComponent(ep?.slug || episodeId)}#discover`;
    try {
      if (navigator.share) {
        await navigator.share({ title: ep?.title || 'بودكاست طَفْرة', url });
      } else {
        await navigator.clipboard.writeText(url);
        triggerFeedback('تم نسخ رابط الحلقة للمشاركة');
      }
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        triggerFeedback('تم نسخ رابط الحلقة للمشاركة');
      } catch {
        triggerFeedback('يمكنك نسخ الرابط من شريط المتصفح.');
      }
    }
  };

  async function toggleLikeEpisode(episodeId) {
    if (!state.user) {
      triggerFeedback('سجّل دخولك لتسجيل إعجابك بالحلقة.');
      setTimeout(() => (window.location.href = 'login.html'), 900);
      return;
    }
    try {
      const { data, error } = await sb.rpc(cfg.RPCS.TOGGLE_LIKE, { p_episode_id: episodeId });
      if (error) throw error;
      if (data?.liked) state.likedIds.add(episodeId);
      else state.likedIds.delete(episodeId);
      const ep = state.episodes.find((item) => item.id === episodeId);
      if (ep && typeof data?.likes_count === 'number') ep.likes_count = data.likes_count;
      renderEpisodes();
      updatePlayerActionButtons();
      triggerFeedback(data?.liked ? 'شكرًا لإعجابك بالحلقة!' : 'تم إلغاء الإعجاب');
    } catch (err) {
      triggerFeedback('تعذر تحديث الإعجاب.', true);
    }
  }

  function updatePlayerActionButtons() {
    const id = state.activeEpisodeId;
    if (!id) return;
    const ep = state.episodes.find((item) => item.id === id);
    const likeBtn = document.getElementById('playerLikeBtn');
    const saveBtn = document.getElementById('playerSaveBtn');
    const viewsEl = document.getElementById('playerViewsCount');
    if (likeBtn && ep) {
      const liked = state.likedIds.has(id);
      likeBtn.classList.toggle('is-active', liked);
      likeBtn.innerHTML = `❤ <span>${utils.formatNumberAr(ep.likes_count)}</span>`;
    }
    if (saveBtn) {
      const saved = state.savedIds.has(id);
      saveBtn.classList.toggle('is-active', saved);
      saveBtn.textContent = saved ? 'محفوظة ✓' : 'حفظ الحلقة';
    }
    if (viewsEl && ep) {
      viewsEl.textContent = `${utils.formatNumberAr(ep.views_count)} مشاهدة`;
    }
  }

  // ---------------------------------------------------------------------------
  // Episode Player Modal (OPEN TO ALL VISITORS — NO LOGIN REQUIRED!)
  // ---------------------------------------------------------------------------
  window.enterEpisode = async function (episodeId) {
    const ep = state.episodes.find((item) => item.id === episodeId);
    if (!ep) {
      triggerFeedback('الحلقة غير متاحة حاليًا.', true);
      return;
    }

    state.activeEpisodeId = ep.id;
    let overlay = document.getElementById('publicPodcastPreview');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'publicPodcastPreview';
      overlay.innerHTML = `
        <div class="public-podcast-backdrop" data-close-preview>
          <section class="public-podcast-modal" role="dialog" aria-modal="true" aria-labelledby="publicPodcastTitle" dir="rtl">
            <button type="button" class="public-podcast-close" data-close-preview aria-label="إغلاق">✕</button>
            <div class="public-podcast-media" id="publicPodcastMedia"></div>
            <div class="public-podcast-info">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-2">
                <span class="public-podcast-eyebrow" id="publicPodcastMeta"></span>
                <div class="flex items-center gap-2 text-xs text-slate-300 font-bold">
                  <span id="playerViewsCount"></span>
                </div>
              </div>
              <h2 id="publicPodcastTitle"></h2>
              <p id="publicPodcastGuest" style="color:#14b8a6;font-weight:700;"></p>
              <p id="publicPodcastDescription"></p>
              <p id="publicPodcastGuestBio" style="font-size:13px;color:#94a3b8;margin-top:8px;"></p>

              <div class="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-slate-700/50">
                <button type="button" id="playerLikeBtn" class="tafra-player-btn">❤ <span>0</span></button>
                <button type="button" id="playerSaveBtn" class="tafra-player-btn">حفظ الحلقة</button>
                <button type="button" id="playerShareBtn" class="tafra-player-btn">مشاركة</button>
              </div>

              <div id="playerCommentsSection" class="mt-6 pt-5 border-t border-slate-700/50">
                <div class="flex items-center justify-between mb-3">
                  <h3 class="text-base font-extrabold text-white">التعليقات (<span id="playerCommentsCount">0</span>)</h3>
                </div>
                <div id="playerCommentFormWrap" class="mb-4"></div>
                <div id="playerCommentsList" class="space-y-2.5 max-h-60 overflow-y-auto"></div>
              </div>
            </div>
          </section>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.querySelectorAll('[data-close-preview]').forEach((el) => {
        el.addEventListener('click', (e) => {
          if (e.target === el) closeEpisodePlayer();
        });
      });
    }

    document.getElementById('publicPodcastMedia').innerHTML = utils.buildPlayerHtml(ep);
    document.getElementById('publicPodcastTitle').textContent = ep.title;
    document.getElementById('publicPodcastMeta').textContent = `${ep.category || 'بودكاست طَفْرة'}${
      ep.episode_number ? ` • حلقة #${ep.episode_number}` : ''
    }${ep.duration ? ` • ${ep.duration}` : ''}`;
    document.getElementById('publicPodcastGuest').textContent = ep.guest_name
      ? `الضيف: ${ep.guest_name}${ep.guest_role ? ` (${ep.guest_role})` : ''}`
      : `تقديم: ${ep.host_name || 'فريق طَفْرة'}`;
    document.getElementById('publicPodcastDescription').textContent = ep.description || '';
    const bioEl = document.getElementById('publicPodcastGuestBio');
    bioEl.textContent = ep.guest_bio ? `عن الضيف: ${ep.guest_bio}` : '';
    bioEl.classList.toggle('hidden', !ep.guest_bio);

    document.getElementById('playerLikeBtn').onclick = () => toggleLikeEpisode(ep.id);
    document.getElementById('playerSaveBtn').onclick = () => window.toggleSavedEpisode(ep.id);
    document.getElementById('playerShareBtn').onclick = () => window.shareEpisode(ep.id);

    updatePlayerActionButtons();
    overlay.classList.add('is-open');
    lockScroll(true);

    // Increment view count once per session per episode (safe RPC)
    const viewKey = `tafra_viewed_${ep.id}`;
    if (!sessionStorage.getItem(viewKey)) {
      sessionStorage.setItem(viewKey, '1');
      sb.rpc(cfg.RPCS.INCREMENT_VIEWS, { p_episode_id: ep.id }).then(({ data, error }) => {
        if (!error && typeof data === 'number') {
          ep.views_count = data;
          updatePlayerActionButtons();
          renderEpisodes();
        }
      });
    }

    // Track watched history if logged in
    if (state.user) {
      sb.from(cfg.TABLES.ACTIVITY)
        .upsert(
          {
            user_id: state.user.id,
            episode_id: ep.id,
            watched_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,episode_id' }
        )
        .then(({ error }) => {
          if (!error) state.watchedIds.add(ep.id);
        });
    }

    loadEpisodeComments(ep);
  };

  function closeEpisodePlayer() {
    const overlay = document.getElementById('publicPodcastPreview');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    const media = document.getElementById('publicPodcastMedia');
    if (media) media.innerHTML = '';
    state.activeEpisodeId = null;
    lockScroll(false);
  }

  async function loadEpisodeComments(ep) {
    const section = document.getElementById('playerCommentsSection');
    const formWrap = document.getElementById('playerCommentFormWrap');
    const listEl = document.getElementById('playerCommentsList');
    const countEl = document.getElementById('playerCommentsCount');
    if (!section || !listEl) return;

    section.classList.toggle('hidden', ep.allow_comments === false);
    if (ep.allow_comments === false) return;

    if (state.user) {
      formWrap.innerHTML = `
        <form id="playerCommentForm" class="flex gap-2">
          <input id="playerCommentInput" type="text" required maxlength="600" placeholder="شاركنا رأيك في الحلقة..." class="story-input flex-1" style="padding:0.65rem 0.9rem;" />
          <button type="submit" class="btn-primary-hero px-5 py-2.5 rounded-xl font-bold text-sm shrink-0">إرسال</button>
        </form>
      `;
      document.getElementById('playerCommentForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('playerCommentInput');
        const content = input.value.trim();
        if (!content) return;
        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        try {
          const authorName =
            state.profile?.full_name ||
            state.user.user_metadata?.full_name ||
            state.user.email?.split('@')[0] ||
            'مستمع';
          const { error } = await sb.from(cfg.TABLES.COMMENTS).insert({
            episode_id: ep.id,
            user_id: state.user.id,
            author_name: authorName,
            content,
            status: 'approved',
          });
          if (error) throw error;
          input.value = '';
          triggerFeedback('تم إضافة تعليقك بنجاح');
          loadEpisodeComments(ep);
        } catch (err) {
          triggerFeedback('تعذر نشر التعليق حاليًا.', true);
        } finally {
          submitBtn.disabled = false;
        }
      });
    } else {
      formWrap.innerHTML = `
        <div class="text-xs text-slate-300 bg-slate-900/60 border border-slate-700/60 rounded-xl p-3 flex items-center justify-between gap-3">
          <span>المشاهدة والاستماع متاحان للجميع. لإضافة تعليق أو حفظ الحلقة يمكنك تسجيل الدخول.</span>
          <a href="login.html" class="text-teal-400 font-extrabold shrink-0 hover:underline">تسجيل الدخول</a>
        </div>
      `;
    }

    const { data, error } = await sb
      .from(cfg.TABLES.COMMENTS)
      .select('id, author_name, content, is_pinned, admin_reply, created_at')
      .eq('episode_id', ep.id)
      .eq('status', 'approved')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    const comments = !error && data ? data : [];
    if (countEl) countEl.textContent = String(comments.length);
    listEl.innerHTML = comments.length
      ? comments
          .map(
            (c) => `
          <div class="p-3 rounded-xl bg-slate-900/65 border border-slate-700/50">
            <div class="flex items-center justify-between gap-2 mb-1">
              <strong class="text-xs text-white">${utils.esc(c.author_name)} ${
              c.is_pinned ? '<span class="text-teal-400 font-bold">• مثبّت</span>' : ''
            }</strong>
              <span class="text-[10px] text-slate-400">${utils.formatDateAr(c.created_at)}</span>
            </div>
            <p class="text-xs text-slate-200 leading-relaxed">${utils.esc(c.content)}</p>
            ${
              c.admin_reply
                ? `<div class="mt-2 p-2 rounded-lg bg-teal-500/10 border border-teal-500/25 text-xs text-teal-200"><strong>رد طَفْرة:</strong> ${utils.esc(
                    c.admin_reply
                  )}</div>`
                : ''
            }
          </div>
        `
          )
          .join('')
      : `<div class="text-xs text-slate-400 text-center py-4">كن أول من يشاركنا رأيه في هذه الحلقة!</div>`;
  }

  // ---------------------------------------------------------------------------
  // Partners Section ("الشركاء") — hidden cleanly if 0 active partners
  // ---------------------------------------------------------------------------
  async function loadPartners() {
    const section = document.getElementById('partners');
    const navLink = document.getElementById('partnersNavLink');
    const mobileNavLink = document.getElementById('mobilePartnersNavLink');
    const grid = document.getElementById('partnersGrid');
    if (!section || !grid) return;

    const { data, error } = await sb
      .from(cfg.TABLES.PARTNERS)
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error || !data || data.length === 0) {
      section.classList.add('hidden');
      if (navLink) navLink.classList.add('hidden');
      if (mobileNavLink) mobileNavLink.classList.add('hidden');
      return;
    }

    state.partners = data;
    section.classList.remove('hidden');
    if (navLink) navLink.classList.remove('hidden');
    if (mobileNavLink) mobileNavLink.classList.remove('hidden');

    grid.innerHTML = data
      .map((partner) => {
        const logoUrl = utils.normalizeImageUrl(partner.logo_url);
        const siteUrl = utils.safeUrl(partner.website_url);
        const tierLabel = cfg.PARTNER_TIERS[partner.tier] || 'شريك';
        return `
          <article class="about-card rounded-3xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div class="flex items-center justify-between gap-3 mb-4">
                <div class="tafra-partner-logo-box">
                  ${
                    logoUrl
                      ? `<img src="${utils.esc(logoUrl)}" alt="${utils.esc(partner.name)}" loading="lazy" />`
                      : `<span>${utils.esc(utils.getInitials(partner.name))}</span>`
                  }
                </div>
                <span class="tafra-tier-pill">${utils.esc(tierLabel)}</span>
              </div>
              <h3 class="text-lg font-extrabold text-white mb-2">${utils.esc(partner.name)}</h3>
              ${
                partner.description
                  ? `<p class="text-sm text-slate-300 leading-relaxed">${utils.esc(partner.description)}</p>`
                  : ''
              }
            </div>
            ${
              siteUrl
                ? `<a href="${utils.esc(siteUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs font-extrabold text-teal-400 hover:text-teal-300 inline-flex items-center gap-1.5 mt-1">
                    زيارة الموقع
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
                  </a>`
                : ''
            }
          </article>
        `;
      })
      .join('');
  }

  // ---------------------------------------------------------------------------
  // Public Forms -> tafra_submissions (INSERT-only via RLS)
  // ---------------------------------------------------------------------------
  async function insertSubmission(payload) {
    const { error } = await sb.from(cfg.TABLES.SUBMISSIONS).insert({
      status: 'new',
      ...payload,
    });
    if (error) throw error;
  }

  // Story Nomination Modal ("احكي حكايتك")
  window.openStoryModal = function () {
    document.getElementById('storyForm')?.reset();
    document.getElementById('storyFormContainer')?.classList.remove('hidden');
    document.getElementById('storySuccessContainer')?.classList.add('hidden');
    showModal('storyModal');
  };
  window.closeStoryModal = function () {
    hideModal('storyModal');
  };
  window.handleModalBackdropClick = function (event) {
    if (event.target === document.getElementById('storyModal')) window.closeStoryModal();
  };
  window.handleStorySubmit = async function (event) {
    event.preventDefault();
    const form = event.target;
    const btn = form.querySelector('button[type="submit"]');
    const name = document.getElementById('senderName')?.value.trim() || '';
    const phone = document.getElementById('senderPhone')?.value.trim() || '';
    const email = document.getElementById('senderEmail')?.value.trim() || '';
    const age = document.getElementById('senderAge')?.value.trim() || '';
    const message = document.getElementById('storyTopic')?.value.trim() || '';

    if (btn) btn.disabled = true;
    try {
      await insertSubmission({
        type: 'story_nomination',
        name,
        phone,
        email,
        message,
        metadata: { age },
      });
      const heading = document.getElementById('welcomeHeading');
      if (heading) heading.textContent = name ? `أهلاً بك يا ${name} في طَفْرة!` : 'أهلاً بك في طَفْرة!';
      document.getElementById('storyFormContainer')?.classList.add('hidden');
      document.getElementById('storySuccessContainer')?.classList.remove('hidden');
      triggerFeedback('تم إرسال قصتك لفريق طَفْرة بنجاح');
    } catch (err) {
      triggerFeedback('تعذر إرسال الطلب حاليًا. حاول مرة أخرى.', true);
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  // Podcast Request Modal ("طلب بودكاست") — NO live streaming option
  window.openPodcastRequestModal = function () {
    document.getElementById('podcastRequestForm')?.reset();
    document.getElementById('podcastRequestFormContainer')?.classList.remove('hidden');
    document.getElementById('podcastRequestSuccess')?.classList.add('hidden');
    showModal('podcastRequestModal');
  };
  window.closePodcastRequestModal = function () {
    hideModal('podcastRequestModal');
  };
  window.handlePodcastRequestBackdropClick = function (event) {
    if (event.target === document.getElementById('podcastRequestModal')) window.closePodcastRequestModal();
  };
  window.handlePodcastRequestSubmit = async function (event) {
    event.preventDefault();
    const btn = event.target.querySelector('button[type="submit"]');
    const name = document.getElementById('requestName')?.value.trim() || '';
    const phone = document.getElementById('requestPhone')?.value.trim() || '';
    const proposedTitle = document.getElementById('requestPodcastTitle')?.value.trim() || '';
    const message = document.getElementById('requestPodcastTopic')?.value.trim() || '';
    const speakers = document.getElementById('requestSpeakers')?.value.trim() || '';
    const style = document.getElementById('requestFormat')?.value || 'recorded';

    if (btn) btn.disabled = true;
    try {
      await insertSubmission({
        type: 'podcast_request',
        name,
        phone,
        message,
        metadata: { proposed_title: proposedTitle, speakers, episode_style: style },
      });
      document.getElementById('podcastRequestFormContainer')?.classList.add('hidden');
      document.getElementById('podcastRequestSuccess')?.classList.remove('hidden');
      triggerFeedback('تم إرسال طلب الحلقة بنجاح');
    } catch (err) {
      triggerFeedback('تعذر إرسال الطلب حاليًا. حاول مرة أخرى.', true);
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  // Partner Inquiry Modal ("كن شريكًا معنا")
  window.openPartnerModal = function () {
    document.getElementById('partnerInquiryForm')?.reset();
    document.getElementById('partnerFormContainer')?.classList.remove('hidden');
    document.getElementById('partnerSuccessContainer')?.classList.add('hidden');
    showModal('partnerInquiryModal');
  };
  window.closePartnerModal = function () {
    hideModal('partnerInquiryModal');
  };
  window.handlePartnerBackdropClick = function (event) {
    if (event.target === document.getElementById('partnerInquiryModal')) window.closePartnerModal();
  };
  window.handlePartnerSubmit = async function (event) {
    event.preventDefault();
    const btn = event.target.querySelector('button[type="submit"]');
    const name = document.getElementById('partnerName')?.value.trim() || '';
    const org = document.getElementById('partnerOrg')?.value.trim() || '';
    const email = document.getElementById('partnerEmail')?.value.trim() || '';
    const phone = document.getElementById('partnerPhone')?.value.trim() || '';
    const tier = document.getElementById('partnerTier')?.value || 'partner';
    const message = document.getElementById('partnerMessage')?.value.trim() || '';

    if (btn) btn.disabled = true;
    try {
      await insertSubmission({
        type: 'partner_inquiry',
        name,
        email,
        phone,
        message,
        metadata: { organization: org, tier },
      });
      document.getElementById('partnerFormContainer')?.classList.add('hidden');
      document.getElementById('partnerSuccessContainer')?.classList.remove('hidden');
      triggerFeedback('تم إرسال طلب الشراكة بنجاح');
    } catch (err) {
      triggerFeedback('تعذر إرسال طلب الشراكة حاليًا.', true);
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  // Newsletter Form (Footer)
  document.getElementById('newsletterForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = document.getElementById('newsletterEmail');
    const btn = event.target.querySelector('button[type="submit"]');
    const email = input?.value.trim().toLowerCase() || '';
    if (!utils.isValidEmail(email)) {
      triggerFeedback('يرجى إدخال بريد إلكتروني صحيح.', true);
      return;
    }
    if (btn) btn.disabled = true;
    try {
      await insertSubmission({
        type: 'newsletter',
        name: 'مشترك في النشرة',
        email,
        message: 'طلب الاشتراك في إشعارات الحلقات الجديدة',
      });
      if (input) input.value = '';
      triggerFeedback('تم اشتراكك بنجاح! سنُبلغك فور صدور كل حلقة جديدة.');
    } catch (err) {
      triggerFeedback('تعذر إتمام الاشتراك حاليًا.', true);
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  // Escape key closes any open modal
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (document.getElementById('publicPodcastPreview')?.classList.contains('is-open')) {
      closeEpisodePlayer();
      return;
    }
    ['profileModal', 'podcastsModal', 'podcastRequestModal', 'storyModal', 'partnerInquiryModal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden')) hideModal(id);
    });
  });

  // ---------------------------------------------------------------------------
  // Active Nav Link Sync on Scroll
  // ---------------------------------------------------------------------------
  (function initActiveNavSync() {
    const navLinks = document.querySelectorAll('header nav a.nav-item-link');
    const sections = ['home', 'about', 'discover', 'partners']
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!navLinks.length || !sections.length) return;

    function updateActiveLink() {
      const scrollPos = window.scrollY + 180;
      let currentId = 'home';
      sections.forEach((sec) => {
        if (!sec.classList.contains('hidden') && scrollPos >= sec.offsetTop) currentId = sec.id;
      });
      navLinks.forEach((link) => {
        link.classList.toggle('is-active', link.getAttribute('href') === `#${currentId}`);
      });
    }
    window.addEventListener('scroll', updateActiveLink, { passive: true });
    updateActiveLink();
  })();

  // ---------------------------------------------------------------------------
  // Cursor-Reactive Spotlight & Acoustic Frequency Canvas (Preserved)
  // ---------------------------------------------------------------------------
  (function initLightAcousticCanvas() {
    const canvas = document.getElementById('lightAcousticCanvas');
    const spotlight = document.getElementById('cursorSpotlight');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let time = 0;
    let targetMouseX = window.innerWidth * 0.5;
    let targetMouseY = window.innerHeight * 0.45;
    let currentMouseX = targetMouseX;
    let currentMouseY = targetMouseY;
    let mouseVelocity = 0;

    window.addEventListener('mousemove', (e) => {
      mouseVelocity = Math.min(Math.hypot(e.clientX - targetMouseX, e.clientY - targetMouseY) * 0.15, 18);
      targetMouseX = e.clientX;
      targetMouseY = e.clientY;
    });

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const motes = [];
    function createMotes() {
      motes.length = 0;
      const count = width < 640 ? 18 : 30;
      for (let i = 0; i < count; i++) {
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * 2 + 1,
          vx: (Math.random() - 0.5) * 0.25,
          vy: -Math.random() * 0.25 - 0.05,
          alpha: Math.random() * 0.35 + 0.12,
          isTeal: i % 2 === 0,
        });
      }
    }

    const waves = [
      { amp: 24, freq: 0.0026, speed: 0.018, yRatio: 0.47, color: 'rgba(0, 168, 150, 0.16)', width: 1.25 },
      { amp: 18, freq: 0.0038, speed: -0.014, yRatio: 0.50, color: 'rgba(20, 184, 166, 0.16)', width: 1.1 },
      { amp: 21, freq: 0.0031, speed: 0.012, yRatio: 0.53, color: 'rgba(22, 119, 255, 0.14)', width: 1.2 },
    ];

    function render() {
      ctx.clearRect(0, 0, width, height);
      time += 1;
      currentMouseX += (targetMouseX - currentMouseX) * 0.08;
      currentMouseY += (targetMouseY - currentMouseY) * 0.08;
      mouseVelocity *= 0.92;
      if (spotlight) {
        spotlight.style.left = `${currentMouseX}px`;
        spotlight.style.top = `${currentMouseY}px`;
      }
      waves.forEach((w, idx) => {
        ctx.beginPath();
        ctx.lineWidth = w.width;
        ctx.strokeStyle = w.color;
        const baseY = height * w.yRatio;
        const step = width < 640 ? 8 : 5;
        for (let x = 0; x <= width; x += step) {
          const normX = x / width;
          const edgeFade = Math.sin(normX * Math.PI);
          const cursorBoost = Math.max(0, 1 - Math.abs(x - currentMouseX) / 320) * (8 + mouseVelocity);
          const y = baseY + Math.sin(x * w.freq + time * w.speed + idx * 1.4) * (w.amp + cursorBoost) * Math.pow(edgeFade, 1.3);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      motes.forEach((m) => {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -10) m.y = height + 10;
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = m.isTeal ? `rgba(20, 184, 166, ${m.alpha})` : `rgba(22, 119, 255, ${m.alpha})`;
        ctx.fill();
      });
      requestAnimationFrame(render);
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    resize();
    createMotes();
    if (!prefersReduced) {
      window.addEventListener('resize', () => {
        resize();
        createMotes();
      });
      render();
    }
  })();

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------
  async function init() {
    await Promise.all([loadSiteSettings(), loadEpisodes(), loadPartners(), syncAuthState()]);

    // Open episode directly if ?ep=<slug|id> is in URL
    const epParam = new URLSearchParams(window.location.search).get('ep');
    if (epParam) {
      const target = state.episodes.find((item) => item.slug === epParam || item.id === epParam);
      if (target) window.enterEpisode(target.id);
    }

    // Listen to auth changes (e.g., cross-tab login/logout)
    sb.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        syncAuthState();
      }
    });
  }

  init();
})();
