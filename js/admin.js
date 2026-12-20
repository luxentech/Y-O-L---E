// =============================================================================
// Tafra (طَفْرة) Podcast Platform — Admin Dashboard Controller (admin.html)
// Zero-flash Supabase Auth + tafra_admin_profiles guard; 100% live CRUD.
// =============================================================================
(function () {
  const sb = window.tafraSupabase;
  const cfg = window.TAFRA_CONFIG;
  const utils = window.TafraUtils;
  const auth = window.TafraAuthHelper;

  if (!sb || !cfg || !utils) return;

  const adminState = {
    user: null,
    adminProfile: null,
    episodes: [],
    partners: [],
    submissions: [],
    comments: [],
    users: [],
    settings: null,
    submissionTypeFilter: 'all',
    submissionStatusFilter: 'all',
    commentStatusFilter: 'all',
    currentRoute: 'dashboard',
  };

  // ---------------------------------------------------------------------------
  // UI Utilities
  // ---------------------------------------------------------------------------
  function esc(v) {
    return utils.esc(v);
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${type === 'error' ? '⚠️' : '✅'}</span><span>${esc(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 250);
    }, 3400);
  }

  function openModal({ title, subtitle = '', bodyHtml, footerHtml = '', size = '' }) {
    const backdrop = document.getElementById('appModal');
    const box = document.getElementById('appModalBox');
    box.className = 'modal-box' + (size ? ' ' + size : '');
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalSubtitle').textContent = subtitle;
    document.getElementById('modalBody').innerHTML = bodyHtml;
    const footer = document.getElementById('modalFooter');
    if (footerHtml) {
      footer.innerHTML = footerHtml;
      footer.style.display = 'flex';
    } else {
      footer.style.display = 'none';
    }
    backdrop.classList.add('open');
  }

  window.closeModal = function () {
    document.getElementById('appModal')?.classList.remove('open');
  };

  function openConfirm({ title, message, onConfirm, confirmText = 'تأكيد الحذف' }) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    const btn = document.getElementById('confirmActionBtn');
    btn.textContent = confirmText;
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        await onConfirm();
      } finally {
        btn.disabled = false;
        window.closeConfirm();
      }
    };
    document.getElementById('confirmModal')?.classList.add('open');
  }

  window.closeConfirm = function () {
    document.getElementById('confirmModal')?.classList.remove('open');
  };

  function statusBadgeHtml(status) {
    const map = {
      published: ['badge-green', 'منشورة'],
      draft: ['badge-gray', 'مسودة'],
      scheduled: ['badge-blue', 'مجدولة'],
      new: ['badge-blue', 'جديد'],
      reviewed: ['badge-green', 'تمت المراجعة'],
      archived: ['badge-gray', 'مؤرشف'],
      approved: ['badge-green', 'معتمد'],
      pending: ['badge-orange', 'بانتظار المراجعة'],
      hidden: ['badge-red', 'مخفي'],
      active: ['badge-green', 'نشط'],
      disabled: ['badge-red', 'معطل'],
    };
    const [cls, label] = map[status] || ['badge-gray', status];
    return `<span class="badge ${cls}"><span class="badge-dot-inner"></span>${esc(label)}</span>`;
  }

  // ---------------------------------------------------------------------------
  // Sidebar & Navigation (ZERO Live Streaming)
  // ---------------------------------------------------------------------------
  const NAV_ITEMS = [
    { id: 'dashboard', label: 'الرئيسية', icon: '<rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect>' },
    { id: 'episodes', label: 'إدارة الحلقات', icon: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line>' },
    { id: 'partners', label: 'الشركاء', icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>' },
    { id: 'submissions', label: 'الطلبات والرسائل', icon: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline>' },
    { id: 'comments', label: 'إدارة التعليقات', icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>' },
    { id: 'users', label: 'المستخدمون', icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><polyline points="17 11 19 13 23 9"></polyline>' },
    { id: 'settings', label: 'إعدادات المنصة', icon: '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>' },
  ];

  function renderSidebar() {
    const nav = document.getElementById('sidebarNav');
    const newSubmissionsCount = adminState.submissions.filter((s) => s.status === 'new').length;
    nav.innerHTML = NAV_ITEMS.map((item) => {
      const badge =
        item.id === 'submissions' && newSubmissionsCount > 0
          ? `<span class="nav-pill-count">${newSubmissionsCount}</span>`
          : '';
      return `
        <button class="nav-item ${adminState.currentRoute === item.id ? 'active' : ''}" onclick="navigateTo('${item.id}')" title="${item.label}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>
          <span class="nav-label" style="flex:1;">${item.label}</span>
          ${badge}
        </button>
      `;
    }).join('');
  }

  window.toggleSidebarCollapse = function () {
    document.getElementById('sidebar')?.classList.toggle('collapsed');
  };

  window.toggleMobileSidebar = function (open) {
    document.getElementById('sidebar')?.classList.toggle('mobile-open', open);
    document.getElementById('mobileBackdrop')?.classList.toggle('open', open);
  };

  window.navigateTo = function (route) {
    adminState.currentRoute = route;
    window.toggleMobileSidebar(false);
    renderSidebar();
    const item = NAV_ITEMS.find((n) => n.id === route);
    document.getElementById('topbarPageTitle').textContent = item ? item.label : 'لوحة التحكم';
    renderCurrentView();
  };

  window.handleLogout = async function () {
    await auth.signOut();
    window.location.replace('login.html');
  };

  function updateTopbarMeta() {
    const adminName = document.getElementById('topbarAdminName');
    const adminAvatar = document.getElementById('topbarAdminAvatar');
    const adminRole = document.getElementById('topbarAdminRole');
    const displayName = adminState.adminProfile?.full_name || 'مدير طَفْرة';
    if (adminName) adminName.textContent = displayName;
    if (adminAvatar) adminAvatar.textContent = utils.getInitials(displayName);
    if (adminRole) {
      const roleLabels = { super_admin: 'مدير عام', admin: 'مشرف', editor: 'محرر' };
      adminRole.textContent = roleLabels[adminState.adminProfile?.role] || 'مشرف';
    }
  }

  // ---------------------------------------------------------------------------
  // Data Loader (Live Supabase Queries)
  // ---------------------------------------------------------------------------
  async function loadAllData() {
    const [epRes, partRes, subRes, comRes, usrRes, setRes] = await Promise.all([
      sb.from(cfg.TABLES.EPISODES).select('*').order('created_at', { ascending: false }),
      sb.from(cfg.TABLES.PARTNERS).select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      sb.from(cfg.TABLES.SUBMISSIONS).select('*').order('created_at', { ascending: false }),
      sb.from(cfg.TABLES.COMMENTS).select('*').order('created_at', { ascending: false }),
      sb.from(cfg.TABLES.USER_PROFILES).select('*').order('created_at', { ascending: false }),
      sb.from(cfg.TABLES.SITE_SETTINGS).select('*').eq('id', 1).maybeSingle(),
    ]);

    if (epRes.data) adminState.episodes = epRes.data;
    if (partRes.data) adminState.partners = partRes.data;
    if (subRes.data) adminState.submissions = subRes.data;
    if (comRes.data) adminState.comments = comRes.data;
    if (usrRes.data) adminState.users = usrRes.data;
    if (setRes.data) adminState.settings = setRes.data;

    renderSidebar();
  }

  // ---------------------------------------------------------------------------
  // SVG Bar Chart Helper
  // ---------------------------------------------------------------------------
  function renderCleanBarChartSVG(items, emptyText) {
    if (!items || items.length === 0) {
      return `<div style="height:220px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(10,22,38,.92);border:1px solid rgba(148,163,184,.14);border-radius:14px;color:#b9c8da;font-size:13px;">
        <div style="font-weight:700;margin-bottom:4px;">0 بيانات مسجلة</div>
        <div style="font-size:12px;">${esc(emptyText)}</div>
      </div>`;
    }
    const maxVal = Math.max(...items.map((i) => i.value), 1);
    const width = 560;
    const height = 220;
    const padBottom = 36;
    const padTop = 26;
    const chartH = height - padBottom - padTop;
    const slotW = (width - 40) / items.length;
    const barW = Math.min(46, Math.max(16, Math.floor(slotW - 14)));

    const bars = items
      .map((item, idx) => {
        const x = 20 + idx * slotW + (slotW - barW) / 2;
        const h = Math.max(6, Math.round((item.value / maxVal) * chartH));
        const y = padTop + (chartH - h);
        const color = idx % 2 === 0 ? '#14B8A6' : '#009DFF';
        return `
          <g>
            <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="${color}"></rect>
            <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="#eef5ff">${item.value}</text>
            <text x="${x + barW / 2}" y="${height - 10}" text-anchor="middle" font-size="10" fill="#a9bbce">${esc(String(item.label).slice(0, 12))}</text>
          </g>
        `;
      })
      .join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:220px;overflow:visible;">
        <line x1="16" y1="${padTop + chartH}" x2="${width - 16}" y2="${padTop + chartH}" stroke="rgba(148,163,184,.25)" stroke-width="1.5"></line>
        ${bars}
      </svg>
    `;
  }

  // ---------------------------------------------------------------------------
  // VIEW 1: DASHBOARD
  // ---------------------------------------------------------------------------
  function renderDashboardView() {
    const totalEpisodes = adminState.episodes.length;
    const publishedCount = adminState.episodes.filter((e) => e.status === 'published').length;
    const totalViews = adminState.episodes.reduce((s, e) => s + (Number(e.views_count) || 0), 0);
    const totalLikes = adminState.episodes.reduce((s, e) => s + (Number(e.likes_count) || 0), 0);
    const activePartners = adminState.partners.filter((p) => p.is_active).length;
    const unreadSubmissions = adminState.submissions.filter((s) => s.status === 'new').length;
    const totalComments = adminState.comments.length;
    const totalUsers = adminState.users.length;

    const kpis = [
      { label: 'إجمالي الحلقات', val: totalEpisodes, color: '#14B8A6' },
      { label: 'الحلقات المنشورة', val: publishedCount, color: '#10B981' },
      { label: 'إجمالي المشاهدات', val: totalViews, color: '#009DFF' },
      { label: 'إجمالي الإعجابات', val: totalLikes, color: '#F97316' },
      { label: 'الشركاء النشطون', val: activePartners, color: '#14B8A6' },
      { label: 'الرسائل الجديدة', val: unreadSubmissions, color: '#EF4444' },
      { label: 'التعليقات', val: totalComments, color: '#009DFF' },
      { label: 'المستخدمون المسجلون', val: totalUsers, color: '#10B981' },
    ];

    const viewsChart = [...adminState.episodes]
      .sort((a, b) => (Number(b.views_count) || 0) - (Number(a.views_count) || 0))
      .slice(0, 6)
      .map((e) => ({ label: e.title, value: Number(e.views_count) || 0 }));

    const catMap = {};
    adminState.episodes.forEach((e) => {
      const cat = e.category || 'أخرى';
      catMap[cat] = (catMap[cat] || 0) + 1;
    });
    const catChart = Object.entries(catMap).map(([label, value]) => ({ label, value }));

    const topEps = [...adminState.episodes]
      .sort((a, b) => (Number(b.views_count) || 0) - (Number(a.views_count) || 0))
      .slice(0, 5);

    const recentSubs = adminState.submissions.slice(0, 5);

    return `
      <div class="card flex-between">
        <div>
          <h3 class="card-title">إجراءات سريعة</h3>
          <p class="card-subtitle">إدارة كاملة لحلقات وشركاء ورسائل بودكاست طَفْرة من Supabase مباشرة</p>
        </div>
        <div class="flex-gap">
          <button class="btn btn-primary btn-sm" onclick="openEpisodeModal()">+ إضافة حلقة</button>
          <button class="btn btn-navy btn-sm" onclick="openPartnerModal()">+ إضافة شريك</button>
          <button class="btn btn-light btn-sm" onclick="navigateTo('submissions')">الطلبات (${unreadSubmissions} جديد)</button>
        </div>
      </div>

      <div class="kpi-grid" style="grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));">
        ${kpis
          .map(
            (k) => `
          <div class="kpi-card">
            <div class="kpi-top">
              <div class="kpi-icon" style="background:${k.color}20;color:${k.color};font-weight:900;">●</div>
              <span class="kpi-trend">مباشر</span>
            </div>
            <div class="kpi-value">${utils.formatNumberAr(k.val)}</div>
            <div class="kpi-label">${k.label}</div>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">المشاهدات لكل حلقة</h3>
              <p class="card-subtitle">أعلى 6 حلقات مشاهدة</p>
            </div>
          </div>
          ${renderCleanBarChartSVG(viewsChart, 'أضف حلقات لعرض المشاهدات الحقيقية هنا')}
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">توزيع الحلقات حسب التصنيف</h3>
              <p class="card-subtitle">إجمالي كل تصنيف في المنصة</p>
            </div>
          </div>
          ${renderCleanBarChartSVG(catChart, 'أضف حلقات لعرض توزيع التصنيفات')}
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">أكثر الحلقات مشاهدة</h3></div>
          ${
            topEps.length === 0
              ? `<div style="text-align:center;padding:26px;color:var(--text-secondary);font-size:13px;">لا توجد حلقات بعد.</div>`
              : `<div style="display:flex;flex-direction:column;gap:10px;">
                  ${topEps
                    .map(
                      (ep, i) => `
                    <div class="flex-between" style="padding:10px 12px;background:rgba(10,22,38,.7);border:1px solid rgba(148,163,184,.12);border-radius:12px;">
                      <div style="font-size:13px;font-weight:700;">${i + 1}. ${esc(ep.title)}</div>
                      <div style="font-size:12px;color:#14B8A6;font-weight:700;white-space:nowrap;">${utils.formatNumberAr(ep.views_count)} مشاهدة</div>
                    </div>`
                    )
                    .join('')}
                </div>`
          }
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">أحدث الطلبات والرسائل</h3>
            <button class="btn btn-light btn-sm" onclick="navigateTo('submissions')">عرض الكل</button>
          </div>
          ${
            recentSubs.length === 0
              ? `<div style="text-align:center;padding:26px;color:var(--text-secondary);font-size:13px;">لا توجد رسائل أو طلبات بعد.</div>`
              : `<div style="display:flex;flex-direction:column;gap:10px;">
                  ${recentSubs
                    .map(
                      (sub) => `
                    <div class="flex-between" style="padding:10px 12px;background:rgba(10,22,38,.7);border:1px solid rgba(148,163,184,.12);border-radius:12px;cursor:pointer;" onclick="viewSubmissionModal('${sub.id}')">
                      <div>
                        <div style="font-size:13px;font-weight:700;">${esc(sub.name || sub.email || 'زائر')}</div>
                        <div style="font-size:11px;color:var(--text-secondary);">${esc(cfg.SUBMISSION_TYPES[sub.type] || sub.type)} • ${utils.formatDateAr(sub.created_at)}</div>
                      </div>
                      ${statusBadgeHtml(sub.status)}
                    </div>`
                    )
                    .join('')}
                </div>`
          }
        </div>
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: EPISODES MANAGER (Full CRUD + Upload + Auto YouTube Thumbnail)
  // ---------------------------------------------------------------------------
  function renderEpisodesView() {
    return `
      <div class="card flex-between">
        <div class="flex-gap" style="flex:1;">
          <input type="text" id="epSearch" class="form-control" style="max-width:260px;" placeholder="ابحث بعنوان الحلقة أو الضيف..." oninput="filterEpisodesAdmin()" />
          <select id="epStatusFilter" class="form-control" style="max-width:160px;" onchange="filterEpisodesAdmin()">
            <option value="all">كل الحالات</option>
            <option value="published">منشورة</option>
            <option value="draft">مسودة</option>
            <option value="scheduled">مجدولة</option>
          </select>
        </div>
        <button class="btn btn-primary" onclick="openEpisodeModal()">+ إضافة حلقة جديدة</button>
      </div>
      <div id="episodesTableContainer">${renderEpisodesTableHtml(adminState.episodes)}</div>
    `;
  }

  function renderEpisodesTableHtml(list) {
    if (!list.length) {
      return `
        <div class="empty-state">
          <div class="empty-icon">🎙️</div>
          <div class="empty-title">لا توجد حلقات مطابقة</div>
          <div class="empty-desc">أضف حلقة جديدة مع رابط يوتيوب أو فيديو أو صوت وصورة غلاف.</div>
          <button class="btn btn-primary" onclick="openEpisodeModal()">+ إضافة أول حلقة</button>
        </div>`;
    }

    return `
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>الحلقة</th>
              <th>الضيف</th>
              <th>التصنيف</th>
              <th>المشاهدات / الإعجابات</th>
              <th>مميزة</th>
              <th>الحالة</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map(
                (ep) => `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px;">
                    ${
                      ep.thumbnail_url
                        ? `<img src="${esc(utils.normalizeImageUrl(ep.thumbnail_url))}" style="width:56px;height:40px;border-radius:8px;object-fit:cover;flex-shrink:0;" />`
                        : `<div style="width:56px;height:40px;border-radius:8px;background:#0b1628;display:flex;align-items:center;justify-content:center;font-size:10px;color:#94a3b8;flex-shrink:0;">بدون</div>`
                    }
                    <div>
                      <div style="font-weight:800;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(ep.title)}</div>
                      <div style="font-size:11px;color:var(--text-secondary);">${ep.episode_number ? `حلقة #${ep.episode_number} • ` : ''}${esc(ep.duration || '00:00')}</div>
                    </div>
                  </div>
                </td>
                <td>${esc(ep.guest_name || '—')}</td>
                <td><span class="badge badge-blue">${esc(ep.category || '—')}</span></td>
                <td style="white-space:nowrap;">${utils.formatNumberAr(ep.views_count)} 👁 • ${utils.formatNumberAr(ep.likes_count)} ❤</td>
                <td>
                  <button class="btn btn-sm ${ep.is_featured ? 'btn-orange' : 'btn-light'}" onclick="toggleEpisodeFeatured('${ep.id}', ${!ep.is_featured})" title="تفعيل/إلغاء كمميزة">
                    ${ep.is_featured ? '★ مميزة' : '☆ عادية'}
                  </button>
                </td>
                <td>${statusBadgeHtml(ep.status)}</td>
                <td>
                  <div class="flex-gap" style="flex-wrap:nowrap;">
                    <button class="btn btn-sm ${ep.status === 'published' ? 'btn-light' : 'btn-success'}" onclick="toggleEpisodeStatus('${ep.id}', '${ep.status === 'published' ? 'draft' : 'published'}')">
                      ${ep.status === 'published' ? 'إخفاء' : 'نشر'}
                    </button>
                    <button class="btn btn-light btn-sm" onclick="openEpisodeModal('${ep.id}')">تعديل</button>
                    <button class="btn btn-danger btn-sm" onclick="confirmDeleteEpisode('${ep.id}')">حذف</button>
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  window.filterEpisodesAdmin = function () {
    const q = (document.getElementById('epSearch')?.value || '').trim().toLowerCase();
    const st = document.getElementById('epStatusFilter')?.value || 'all';
    const filtered = adminState.episodes.filter((ep) => {
      const matchQ = !q || `${ep.title} ${ep.guest_name} ${ep.category}`.toLowerCase().includes(q);
      const matchS = st === 'all' || ep.status === st;
      return matchQ && matchS;
    });
    document.getElementById('episodesTableContainer').innerHTML = renderEpisodesTableHtml(filtered);
  };

  window.openEpisodeModal = function (editId = null) {
    const ep = editId ? adminState.episodes.find((item) => item.id === editId) : null;
    const pubDateValue = ep?.published_at ? new Date(ep.published_at).toISOString().slice(0, 16) : '';

    openModal({
      title: ep ? 'تعديل الحلقة' : 'إضافة حلقة جديدة',
      subtitle: 'يدعم روابط YouTube (مع استخراج صورة الغلاف تلقائياً) أو Google Drive أو MP4 أو ملف صوتي.',
      size: 'modal-xl',
      bodyHtml: `
        <form id="episodeForm" onsubmit="saveEpisodeForm(event, '${editId || ''}')">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">عنوان الحلقة *</label>
              <input type="text" id="epTitle" class="form-control" required value="${esc(ep?.title || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">رقم الحلقة</label>
              <input type="number" id="epNumber" class="form-control" min="1" value="${esc(ep?.episode_number ?? '')}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">وصف الحلقة *</label>
            <textarea id="epDesc" class="form-control" rows="3" required>${esc(ep?.description || '')}</textarea>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">التصنيف *</label>
              <select id="epCategory" class="form-control">
                ${cfg.CATEGORIES.map((c) => `<option value="${esc(c)}" ${ep?.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">اسم المذيع / المقدم</label>
              <input type="text" id="epHost" class="form-control" value="${esc(ep?.host_name || 'فريق طَفْرة')}" />
            </div>
            <div class="form-group">
              <label class="form-label">المدة (مثال: 42:15)</label>
              <input type="text" id="epDuration" class="form-control" dir="ltr" value="${esc(ep?.duration || '00:00')}" />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">اسم الضيف *</label>
              <input type="text" id="epGuestName" class="form-control" required value="${esc(ep?.guest_name || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">صفة / مسمى الضيف</label>
              <input type="text" id="epGuestRole" class="form-control" value="${esc(ep?.guest_role || '')}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">نبذة عن الضيف</label>
            <textarea id="epGuestBio" class="form-control" rows="2">${esc(ep?.guest_bio || '')}</textarea>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">رابط الفيديو (YouTube / Google Drive / MP4)</label>
              <input type="url" id="epVideoUrl" class="form-control" dir="ltr" placeholder="https://www.youtube.com/watch?v=..." value="${esc(ep?.video_url || '')}" oninput="autoExtractYouTubeThumb()" />
            </div>
            <div class="form-group">
              <label class="form-label">رابط الصوت (MP3 اختياري)</label>
              <input type="url" id="epAudioUrl" class="form-control" dir="ltr" placeholder="https://..." value="${esc(ep?.audio_url || '')}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">صورة الغلاف (رفع مباشر إلى Supabase Storage أو رابط خارجي)</label>
            <div class="flex-gap">
              <input type="text" id="epThumbUrl" class="form-control" dir="ltr" style="flex:1;" placeholder="https://..." value="${esc(ep?.thumbnail_url || '')}" oninput="updateEpThumbPreview()" />
              <label class="btn btn-navy btn-sm" style="cursor:pointer;">
                رفع صورة
                <input type="file" accept="image/*" style="display:none;" onchange="handleUploadEpisodeThumb(this)" />
              </label>
              <button type="button" class="btn btn-light btn-sm" onclick="autoExtractYouTubeThumb(true)">سحب من YouTube</button>
            </div>
            <div id="epThumbPreview" style="margin-top:8px;">
              ${ep?.thumbnail_url ? `<img src="${esc(utils.normalizeImageUrl(ep.thumbnail_url))}" style="height:110px;border-radius:12px;object-fit:cover;" />` : ''}
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">الحالة</label>
              <select id="epStatus" class="form-control">
                <option value="published" ${ep?.status === 'published' ? 'selected' : ''}>منشورة (مرئية للجميع)</option>
                <option value="draft" ${!ep || ep?.status === 'draft' ? 'selected' : ''}>مسودة</option>
                <option value="scheduled" ${ep?.status === 'scheduled' ? 'selected' : ''}>مجدولة</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">تاريخ النشر</label>
              <input type="datetime-local" id="epPubDate" class="form-control" value="${esc(pubDateValue)}" />
            </div>
            <div class="form-group" style="justify-content:center;gap:10px;">
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
                <input type="checkbox" id="epFeatured" ${ep?.is_featured ? 'checked' : ''} />
                <span>حلقة مميزة</span>
              </label>
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
                <input type="checkbox" id="epAllowComments" ${ep?.allow_comments !== false ? 'checked' : ''} />
                <span>تفعيل التعليقات</span>
              </label>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;padding-top:14px;border-top:1px solid rgba(148,163,184,.16);">
            <button type="button" class="btn btn-light" onclick="closeModal()">إلغاء</button>
            <button type="submit" class="btn btn-primary" id="epSaveBtn">${ep ? 'حفظ التعديلات' : 'إضافة الحلقة'}</button>
          </div>
        </form>
      `,
    });
  };

  window.updateEpThumbPreview = function () {
    const url = document.getElementById('epThumbUrl')?.value.trim();
    const preview = document.getElementById('epThumbPreview');
    if (!preview) return;
    preview.innerHTML = url
      ? `<img src="${esc(utils.normalizeImageUrl(url))}" style="height:110px;border-radius:12px;object-fit:cover;" />`
      : '';
  };

  window.autoExtractYouTubeThumb = function (force = false) {
    const videoUrl = document.getElementById('epVideoUrl')?.value.trim() || '';
    const thumbInput = document.getElementById('epThumbUrl');
    if (!thumbInput) return;
    const ytThumb = utils.getYouTubeThumb(videoUrl);
    if (ytThumb && (force || !thumbInput.value.trim())) {
      thumbInput.value = ytThumb;
      window.updateEpThumbPreview();
      if (force) showToast('تم استخراج صورة الغلاف من YouTube');
    } else if (force) {
      showToast('أدخل رابط YouTube صحيح أولاً', 'error');
    }
  };

  window.handleUploadEpisodeThumb = async function (input) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      showToast('جاري رفع الصورة...');
      const url = await utils.uploadImageToBucket(cfg.BUCKETS.EPISODE_THUMBNAILS, file, 'episodes');
      document.getElementById('epThumbUrl').value = url;
      window.updateEpThumbPreview();
      showToast('تم رفع الصورة بنجاح');
    } catch (err) {
      showToast(err?.message || 'فشل رفع الصورة', 'error');
    }
  };

  window.saveEpisodeForm = async function (event, editId) {
    event.preventDefault();
    const btn = document.getElementById('epSaveBtn');
    btn.disabled = true;

    const title = document.getElementById('epTitle').value.trim();
    const status = document.getElementById('epStatus').value;
    const pubDateInput = document.getElementById('epPubDate').value;
    const numRaw = document.getElementById('epNumber').value.trim();

    const payload = {
      title,
      description: document.getElementById('epDesc').value.trim(),
      category: document.getElementById('epCategory').value,
      host_name: document.getElementById('epHost').value.trim() || 'فريق طَفْرة',
      duration: document.getElementById('epDuration').value.trim() || '00:00',
      episode_number: numRaw ? Number(numRaw) : null,
      guest_name: document.getElementById('epGuestName').value.trim(),
      guest_role: document.getElementById('epGuestRole').value.trim(),
      guest_bio: document.getElementById('epGuestBio').value.trim(),
      video_url: document.getElementById('epVideoUrl').value.trim(),
      audio_url: document.getElementById('epAudioUrl').value.trim(),
      thumbnail_url: document.getElementById('epThumbUrl').value.trim(),
      status,
      is_featured: document.getElementById('epFeatured').checked,
      allow_comments: document.getElementById('epAllowComments').checked,
      published_at: pubDateInput ? new Date(pubDateInput).toISOString() : status === 'published' ? new Date().toISOString() : null,
    };

    try {
      if (editId) {
        const { error } = await sb.from(cfg.TABLES.EPISODES).update(payload).eq('id', editId);
        if (error) throw error;
        showToast('تم تحديث الحلقة بنجاح');
      } else {
        payload.slug = utils.slugify(title);
        const { error } = await sb.from(cfg.TABLES.EPISODES).insert(payload);
        if (error) throw error;
        showToast('تم إضافة الحلقة بنجاح');
      }
      await loadAllData();
      window.closeModal();
      renderCurrentView();
    } catch (err) {
      showToast(err?.message || 'تعذر حفظ الحلقة', 'error');
      btn.disabled = false;
    }
  };

  window.toggleEpisodeStatus = async function (id, newStatus) {
    const patch = { status: newStatus };
    if (newStatus === 'published') patch.published_at = new Date().toISOString();
    const { error } = await sb.from(cfg.TABLES.EPISODES).update(patch).eq('id', id);
    if (error) {
      showToast('تعذر تغيير حالة الحلقة', 'error');
      return;
    }
    await loadAllData();
    showToast(newStatus === 'published' ? 'تم نشر الحلقة' : 'تم تحويل الحلقة لمسودة');
    renderCurrentView();
  };

  window.toggleEpisodeFeatured = async function (id, featured) {
    const { error } = await sb.from(cfg.TABLES.EPISODES).update({ is_featured: featured }).eq('id', id);
    if (error) {
      showToast('تعذر التحديث', 'error');
      return;
    }
    await loadAllData();
    showToast(featured ? 'تم تمييز الحلقة' : 'تم إلغاء تمييز الحلقة');
    renderCurrentView();
  };

  window.confirmDeleteEpisode = function (id) {
    openConfirm({
      title: 'حذف الحلقة',
      message: 'هل أنت متأكد من حذف هذه الحلقة نهائياً من قاعدة البيانات؟',
      onConfirm: async () => {
        const { error } = await sb.from(cfg.TABLES.EPISODES).delete().eq('id', id);
        if (error) {
          showToast('تعذر حذف الحلقة', 'error');
          return;
        }
        await loadAllData();
        showToast('تم حذف الحلقة');
        renderCurrentView();
      },
    });
  };

  // ---------------------------------------------------------------------------
  // VIEW 3: PARTNERS MANAGER ("الشركاء")
  // ---------------------------------------------------------------------------
  function renderPartnersView() {
    return `
      <div class="card flex-between">
        <div>
          <h3 class="card-title">إدارة الشركاء والرعاة (${adminState.partners.length})</h3>
          <p class="card-subtitle">الشركاء النشطون يظهرون تلقائياً في قسم الشركاء بالصفحة الرئيسية</p>
        </div>
        <button class="btn btn-primary" onclick="openPartnerModal()">+ إضافة شريك جديد</button>
      </div>
      ${
        adminState.partners.length === 0
          ? `<div class="empty-state">
              <div class="empty-icon">🤝</div>
              <div class="empty-title">لا يوجد شركاء مضافون بعد</div>
              <div class="empty-desc">عند إضافة أول شريك نشط، سيظهر قسم الشركاء تلقائياً في الصفحة الرئيسية.</div>
              <button class="btn btn-primary" onclick="openPartnerModal()">+ إضافة شريك</button>
            </div>`
          : `<div class="grid-3">
              ${adminState.partners
                .map((p) => {
                  const logo = utils.normalizeImageUrl(p.logo_url);
                  return `
                  <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
                    <div>
                      <div class="flex-between" style="margin-bottom:12px;">
                        <div style="width:58px;height:58px;border-radius:14px;background:rgba(10,22,38,.9);border:1px solid rgba(148,163,184,.18);display:flex;align-items:center;justify-content:center;overflow:hidden;font-weight:900;color:#14B8A6;">
                          ${logo ? `<img src="${esc(logo)}" style="width:100%;height:100%;object-fit:contain;padding:6px;" />` : esc(utils.getInitials(p.name))}
                        </div>
                        <span class="badge ${p.is_active ? 'badge-green' : 'badge-gray'}">${p.is_active ? 'نشط' : 'مخفي'}</span>
                      </div>
                      <h4 style="font-size:15px;font-weight:800;margin-bottom:4px;">${esc(p.name)}</h4>
                      <div style="font-size:11px;color:#14B8A6;font-weight:700;margin-bottom:6px;">${esc(cfg.PARTNER_TIERS[p.tier] || 'شريك')} • الترتيب: ${p.display_order}</div>
                      <p style="font-size:12px;color:var(--text-secondary);">${esc(p.description || '')}</p>
                    </div>
                    <div class="flex-between" style="padding-top:12px;border-top:1px solid rgba(148,163,184,.14);">
                      <button class="btn btn-sm ${p.is_active ? 'btn-light' : 'btn-success'}" onclick="togglePartnerActive('${p.id}', ${!p.is_active})">${p.is_active ? 'إخفاء' : 'تفعيل'}</button>
                      <div class="flex-gap">
                        <button class="btn btn-light btn-sm" onclick="openPartnerModal('${p.id}')">تعديل</button>
                        <button class="btn btn-danger btn-sm" onclick="confirmDeletePartner('${p.id}')">حذف</button>
                      </div>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>`
      }
    `;
  }

  window.openPartnerModal = function (editId = null) {
    const p = editId ? adminState.partners.find((item) => item.id === editId) : null;
    openModal({
      title: p ? 'تعديل بيانات الشريك' : 'إضافة شريك جديد',
      bodyHtml: `
        <form onsubmit="savePartnerForm(event, '${editId || ''}')">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">اسم الشريك / الجهة *</label>
              <input type="text" id="ptName" class="form-control" required value="${esc(p?.name || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">فئة الشراكة</label>
              <select id="ptTier" class="form-control">
                ${Object.entries(cfg.PARTNER_TIERS)
                  .map(([k, label]) => `<option value="${k}" ${p?.tier === k ? 'selected' : ''}>${label}</option>`)
                  .join('')}
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">شعار الشريك (رفع إلى Supabase Storage أو رابط)</label>
            <div class="flex-gap">
              <input type="text" id="ptLogoUrl" class="form-control" dir="ltr" style="flex:1;" placeholder="https://..." value="${esc(p?.logo_url || '')}" />
              <label class="btn btn-navy btn-sm" style="cursor:pointer;">
                رفع شعار
                <input type="file" accept="image/*" style="display:none;" onchange="handleUploadPartnerLogo(this)" />
              </label>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">رابط الموقع الإلكتروني</label>
              <input type="url" id="ptWebsite" class="form-control" dir="ltr" placeholder="https://..." value="${esc(p?.website_url || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">ترتيب الظهور</label>
              <input type="number" id="ptOrder" class="form-control" value="${esc(p?.display_order ?? 0)}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">نبذة قصيرة</label>
            <textarea id="ptDesc" class="form-control" rows="2">${esc(p?.description || '')}</textarea>
          </div>

          <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;margin-bottom:14px;">
            <input type="checkbox" id="ptActive" ${!p || p.is_active ? 'checked' : ''} />
            <span>نشط (يظهر في الموقع)</span>
          </label>

          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" class="btn btn-light" onclick="closeModal()">إلغاء</button>
            <button type="submit" class="btn btn-primary" id="ptSaveBtn">${p ? 'حفظ التعديلات' : 'إضافة الشريك'}</button>
          </div>
        </form>
      `,
    });
  };

  window.handleUploadPartnerLogo = async function (input) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      showToast('جاري رفع الشعار...');
      const url = await utils.uploadImageToBucket(cfg.BUCKETS.PARTNER_LOGOS, file, 'partners');
      document.getElementById('ptLogoUrl').value = url;
      showToast('تم رفع الشعار بنجاح');
    } catch (err) {
      showToast(err?.message || 'فشل رفع الشعار', 'error');
    }
  };

  window.savePartnerForm = async function (event, editId) {
    event.preventDefault();
    const btn = document.getElementById('ptSaveBtn');
    btn.disabled = true;
    const payload = {
      name: document.getElementById('ptName').value.trim(),
      tier: document.getElementById('ptTier').value,
      logo_url: document.getElementById('ptLogoUrl').value.trim(),
      website_url: document.getElementById('ptWebsite').value.trim(),
      display_order: Number(document.getElementById('ptOrder').value) || 0,
      description: document.getElementById('ptDesc').value.trim(),
      is_active: document.getElementById('ptActive').checked,
    };

    try {
      const { error } = editId
        ? await sb.from(cfg.TABLES.PARTNERS).update(payload).eq('id', editId)
        : await sb.from(cfg.TABLES.PARTNERS).insert(payload);
      if (error) throw error;
      await loadAllData();
      window.closeModal();
      showToast(editId ? 'تم تحديث بيانات الشريك' : 'تم إضافة الشريك بنجاح');
      renderCurrentView();
    } catch (err) {
      showToast(err?.message || 'تعذر حفظ الشريك', 'error');
      btn.disabled = false;
    }
  };

  window.togglePartnerActive = async function (id, active) {
    const { error } = await sb.from(cfg.TABLES.PARTNERS).update({ is_active: active }).eq('id', id);
    if (error) {
      showToast('تعذر التحديث', 'error');
      return;
    }
    await loadAllData();
    showToast(active ? 'تم تفعيل الشريك' : 'تم إخفاء الشريك');
    renderCurrentView();
  };

  window.confirmDeletePartner = function (id) {
    openConfirm({
      title: 'حذف الشريك',
      message: 'هل تريد حذف هذا الشريك نهائياً؟',
      onConfirm: async () => {
        const { error } = await sb.from(cfg.TABLES.PARTNERS).delete().eq('id', id);
        if (error) {
          showToast('تعذر الحذف', 'error');
          return;
        }
        await loadAllData();
        showToast('تم حذف الشريك');
        renderCurrentView();
      },
    });
  };

  // ---------------------------------------------------------------------------
  // VIEW 4: SUBMISSIONS INBOX (tafra_submissions)
  // ---------------------------------------------------------------------------
  function renderSubmissionsView() {
    const types = [
      ['all', 'الكل'],
      ...Object.entries(cfg.SUBMISSION_TYPES),
    ];

    const filtered = adminState.submissions.filter((s) => {
      const matchT = adminState.submissionTypeFilter === 'all' || s.type === adminState.submissionTypeFilter;
      const matchS = adminState.submissionStatusFilter === 'all' || s.status === adminState.submissionStatusFilter;
      return matchT && matchS;
    });

    return `
      <div class="card">
        <div class="flex-between" style="margin-bottom:14px;">
          <div class="tabs-bar" style="margin:0;">
            ${types
              .map(
                ([k, label]) =>
                  `<button class="tab-btn ${adminState.submissionTypeFilter === k ? 'active' : ''}" onclick="setSubmissionType('${k}')">${label}</button>`
              )
              .join('')}
          </div>
          <select class="form-control" style="max-width:170px;" onchange="setSubmissionStatus(this.value)">
            <option value="all" ${adminState.submissionStatusFilter === 'all' ? 'selected' : ''}>كل الحالات</option>
            <option value="new" ${adminState.submissionStatusFilter === 'new' ? 'selected' : ''}>جديد</option>
            <option value="reviewed" ${adminState.submissionStatusFilter === 'reviewed' ? 'selected' : ''}>تمت المراجعة</option>
            <option value="archived" ${adminState.submissionStatusFilter === 'archived' ? 'selected' : ''}>مؤرشف</option>
          </select>
        </div>

        ${
          !filtered.length
            ? `<div class="empty-state">
                <div class="empty-icon">📥</div>
                <div class="empty-title">لا توجد طلبات أو رسائل</div>
                <div class="empty-desc">أي رسالة من نماذج الموقع (احكي حكايتك، طلب بودكاست، شراكة، النشرة) ستظهر هنا فوراً.</div>
              </div>`
            : `<div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>المرسل</th>
                      <th>النوع</th>
                      <th>التواصل</th>
                      <th>التاريخ</th>
                      <th>الحالة</th>
                      <th>الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered
                      .map(
                        (s) => `
                      <tr>
                        <td><strong>${esc(s.name || '—')}</strong></td>
                        <td><span class="badge badge-blue">${esc(cfg.SUBMISSION_TYPES[s.type] || s.type)}</span></td>
                        <td style="font-size:12px;">${esc(s.email || s.phone || '—')}</td>
                        <td style="font-size:12px;">${utils.formatDateAr(s.created_at)}</td>
                        <td>${statusBadgeHtml(s.status)}</td>
                        <td>
                          <div class="flex-gap" style="flex-wrap:nowrap;">
                            <button class="btn btn-light btn-sm" onclick="viewSubmissionModal('${s.id}')">عرض</button>
                            ${
                              s.status !== 'reviewed'
                                ? `<button class="btn btn-success btn-sm" onclick="updateSubmissionStatus('${s.id}', 'reviewed')">تمت المراجعة</button>`
                                : `<button class="btn btn-light btn-sm" onclick="updateSubmissionStatus('${s.id}', 'archived')">أرشفة</button>`
                            }
                            <button class="btn btn-danger btn-sm" onclick="confirmDeleteSubmission('${s.id}')">حذف</button>
                          </div>
                        </td>
                      </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;
  }

  window.setSubmissionType = function (type) {
    adminState.submissionTypeFilter = type;
    renderCurrentView();
  };
  window.setSubmissionStatus = function (st) {
    adminState.submissionStatusFilter = st;
    renderCurrentView();
  };

  window.viewSubmissionModal = function (id) {
    const s = adminState.submissions.find((item) => item.id === id);
    if (!s) return;
    const metaEntries = Object.entries(s.metadata || {}).filter(([, v]) => v !== '' && v !== null && v !== undefined);
    openModal({
      title: cfg.SUBMISSION_TYPES[s.type] || 'تفاصيل الطلب',
      subtitle: utils.formatDateAr(s.created_at),
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div><strong>الاسم:</strong> ${esc(s.name || '—')}</div>
          <div><strong>البريد الإلكتروني:</strong> ${esc(s.email || '—')}</div>
          <div><strong>الهاتف:</strong> ${esc(s.phone || '—')}</div>
          <div><strong>الحالة:</strong> ${statusBadgeHtml(s.status)}</div>
          ${
            metaEntries.length
              ? `<div style="padding:12px;background:rgba(10,22,38,.7);border-radius:12px;border:1px solid rgba(148,163,184,.14);font-size:12.5px;">
                  ${metaEntries.map(([k, v]) => `<div><strong>${esc(k)}:</strong> ${esc(v)}</div>`).join('')}
                </div>`
              : ''
          }
          <div style="padding:14px;background:rgba(10,22,38,.7);border-radius:12px;border:1px solid rgba(148,163,184,.14);line-height:1.8;">
            ${esc(s.message || 'لا يوجد نص مرفق.')}
          </div>
          <div class="flex-gap" style="justify-content:flex-end;margin-top:8px;">
            <button class="btn btn-light btn-sm" onclick="updateSubmissionStatus('${s.id}', 'archived');closeModal();">أرشفة</button>
            <button class="btn btn-success btn-sm" onclick="updateSubmissionStatus('${s.id}', 'reviewed');closeModal();">تحديد كمراجَع</button>
          </div>
        </div>
      `,
    });
  };

  window.updateSubmissionStatus = async function (id, newStatus) {
    const { error } = await sb.from(cfg.TABLES.SUBMISSIONS).update({ status: newStatus }).eq('id', id);
    if (error) {
      showToast('تعذر تحديث الحالة', 'error');
      return;
    }
    await loadAllData();
    showToast('تم تحديث حالة الطلب');
    renderCurrentView();
  };

  window.confirmDeleteSubmission = function (id) {
    openConfirm({
      title: 'حذف الطلب',
      message: 'هل أنت متأكد من حذف هذا الطلب نهائياً؟',
      onConfirm: async () => {
        const { error } = await sb.from(cfg.TABLES.SUBMISSIONS).delete().eq('id', id);
        if (error) {
          showToast('تعذر الحذف', 'error');
          return;
        }
        await loadAllData();
        showToast('تم حذف الطلب');
        renderCurrentView();
      },
    });
  };

  // ---------------------------------------------------------------------------
  // VIEW 5: COMMENTS MODERATION
  // ---------------------------------------------------------------------------
  function renderCommentsView() {
    const filtered = adminState.comments.filter(
      (c) => adminState.commentStatusFilter === 'all' || c.status === adminState.commentStatusFilter
    );
    return `
      <div class="card">
        <div class="tabs-bar">
          ${[
            ['all', 'الكل'],
            ['approved', 'معتمد'],
            ['pending', 'قيد المراجعة'],
            ['hidden', 'مخفي'],
          ]
            .map(
              ([k, label]) =>
                `<button class="tab-btn ${adminState.commentStatusFilter === k ? 'active' : ''}" onclick="setCommentFilter('${k}')">${label}</button>`
            )
            .join('')}
        </div>
        ${
          !filtered.length
            ? `<div class="empty-state">
                <div class="empty-icon">💬</div>
                <div class="empty-title">لا توجد تعليقات</div>
                <div class="empty-desc">التعليقات التي يضيفها المستمعون على الحلقات ستظهر هنا.</div>
              </div>`
            : `<div style="display:flex;flex-direction:column;gap:12px;">
                ${filtered
                  .map((c) => {
                    const ep = adminState.episodes.find((e) => e.id === c.episode_id);
                    return `
                    <div style="padding:16px;background:rgba(10,22,38,.7);border-radius:14px;border:1px solid ${c.is_pinned ? '#14B8A6' : 'rgba(148,163,184,.14)'};">
                      <div class="flex-between">
                        <div>
                          <strong>${esc(c.author_name)}</strong> ${statusBadgeHtml(c.status)} ${c.is_pinned ? '<span class="badge badge-orange">مثبت</span>' : ''}
                          <div style="font-size:11px;color:var(--text-secondary);margin-top:2px;">الحلقة: <strong>${esc(ep ? ep.title : 'غير معروفة')}</strong> • ${utils.formatDateAr(c.created_at)}</div>
                        </div>
                        <div class="flex-gap">
                          <button class="btn btn-light btn-sm" onclick="moderateComment('${c.id}', '${c.status === 'hidden' ? 'approved' : 'hidden'}')">${c.status === 'hidden' ? 'إظهار' : 'إخفاء'}</button>
                          <button class="btn btn-light btn-sm" onclick="togglePinComment('${c.id}', ${!c.is_pinned})">${c.is_pinned ? 'إلغاء التثبيت' : 'تثبيت'}</button>
                          <button class="btn btn-light btn-sm" onclick="openReplyCommentModal('${c.id}')">رد</button>
                          <button class="btn btn-danger btn-sm" onclick="deleteCommentItem('${c.id}')">حذف</button>
                        </div>
                      </div>
                      <p style="font-size:13px;margin-top:10px;">${esc(c.content)}</p>
                      ${c.admin_reply ? `<div style="margin-top:8px;padding:8px 12px;background:rgba(20,184,166,.12);border-radius:10px;font-size:12px;"><strong>رد الإدارة:</strong> ${esc(c.admin_reply)}</div>` : ''}
                    </div>`;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;
  }

  window.setCommentFilter = function (f) {
    adminState.commentStatusFilter = f;
    renderCurrentView();
  };

  window.moderateComment = async function (id, newStatus) {
    const { error } = await sb.from(cfg.TABLES.COMMENTS).update({ status: newStatus }).eq('id', id);
    if (error) {
      showToast('تعذر تحديث التعليق', 'error');
      return;
    }
    await loadAllData();
    showToast('تم تحديث حالة التعليق');
    renderCurrentView();
  };

  window.togglePinComment = async function (id, pin) {
    const { error } = await sb.from(cfg.TABLES.COMMENTS).update({ is_pinned: pin }).eq('id', id);
    if (error) {
      showToast('تعذر تحديث التثبيت', 'error');
      return;
    }
    await loadAllData();
    renderCurrentView();
  };

  window.openReplyCommentModal = function (id) {
    const c = adminState.comments.find((item) => item.id === id);
    openModal({
      title: 'الرد على التعليق',
      size: 'modal-sm',
      bodyHtml: `
        <form onsubmit="saveCommentReply(event, '${id}')">
          <div class="form-group">
            <label class="form-label">نص الرد</label>
            <textarea id="replyInput" class="form-control" rows="3" required>${esc(c?.admin_reply || '')}</textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" class="btn btn-light btn-sm" onclick="closeModal()">إلغاء</button>
            <button type="submit" class="btn btn-primary btn-sm">نشر الرد</button>
          </div>
        </form>
      `,
    });
  };

  window.saveCommentReply = async function (e, id) {
    e.preventDefault();
    const reply = document.getElementById('replyInput').value.trim();
    const { error } = await sb.from(cfg.TABLES.COMMENTS).update({ admin_reply: reply, status: 'approved' }).eq('id', id);
    if (error) {
      showToast('تعذر حفظ الرد', 'error');
      return;
    }
    await loadAllData();
    window.closeModal();
    showToast('تم نشر الرد');
    renderCurrentView();
  };

  window.deleteCommentItem = function (id) {
    openConfirm({
      title: 'حذف التعليق',
      message: 'هل تريد حذف هذا التعليق نهائياً؟',
      onConfirm: async () => {
        const { error } = await sb.from(cfg.TABLES.COMMENTS).delete().eq('id', id);
        if (error) {
          showToast('تعذر حذف التعليق', 'error');
          return;
        }
        await loadAllData();
        showToast('تم حذف التعليق');
        renderCurrentView();
      },
    });
  };

  // ---------------------------------------------------------------------------
  // VIEW 6: USERS
  // ---------------------------------------------------------------------------
  function renderUsersView() {
    return `
      <div class="card flex-between">
        <input type="text" id="usrSearch" class="form-control" style="max-width:300px;" placeholder="ابحث باسم المستخدم أو البريد..." oninput="filterUsersUI()" />
        <span style="font-size:12px;color:var(--text-secondary);">إجمالي المسجلين: <strong>${adminState.users.length}</strong></span>
      </div>
      <div id="usersContainer">${renderUsersTableHtml(adminState.users)}</div>
    `;
  }

  function renderUsersTableHtml(list) {
    if (!list.length) {
      return `<div class="empty-state">
        <div class="empty-icon">👥</div>
        <div class="empty-title">لا يوجد مستخدمون مسجلون في طَفْرة بعد</div>
      </div>`;
    }
    return `
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>الاسم</th>
              <th>البريد الإلكتروني</th>
              <th>الهاتف</th>
              <th>العمر</th>
              <th>التسجيل</th>
              <th>الحالة</th>
              <th>الإجراء</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map(
                (u) => `
              <tr>
                <td><strong>${esc(u.full_name || '—')}</strong></td>
                <td>${esc(u.email || '—')}</td>
                <td>${esc(u.phone || '—')}</td>
                <td>${esc(u.age ?? '—')}</td>
                <td>${utils.formatDateAr(u.created_at)}</td>
                <td>${statusBadgeHtml(u.status)}</td>
                <td>
                  <button class="btn btn-sm ${u.status === 'active' ? 'btn-danger' : 'btn-success'}" onclick="toggleUserStatus('${u.id}', '${u.status === 'active' ? 'disabled' : 'active'}')">
                    ${u.status === 'active' ? 'تعطيل' : 'تفعيل'}
                  </button>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  window.filterUsersUI = function () {
    const q = (document.getElementById('usrSearch')?.value || '').trim().toLowerCase();
    const filtered = adminState.users.filter((u) => `${u.full_name} ${u.email}`.toLowerCase().includes(q));
    document.getElementById('usersContainer').innerHTML = renderUsersTableHtml(filtered);
  };

  window.toggleUserStatus = async function (id, newStatus) {
    const { error } = await sb.from(cfg.TABLES.USER_PROFILES).update({ status: newStatus }).eq('id', id);
    if (error) {
      showToast('تعذر تحديث حالة المستخدم', 'error');
      return;
    }
    await loadAllData();
    showToast(newStatus === 'disabled' ? 'تم تعطيل الحساب' : 'تم تفعيل الحساب');
    renderCurrentView();
  };

  // ---------------------------------------------------------------------------
  // VIEW 7: SITE SETTINGS (Live Sync to Landing Page)
  // ---------------------------------------------------------------------------
  function renderSettingsView() {
    const s = adminState.settings || {};
    const socials = s.social_links || {};
    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">إعدادات المنصة والمحتوى العام</h3>
            <p class="card-subtitle">أي تعديل هنا يُحفظ في قاعدة البيانات ويظهر فوراً على الصفحة الرئيسية</p>
          </div>
        </div>
        <form onsubmit="saveSiteSettingsForm(event)">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">اسم المنصة (بالعربية)</label>
              <input type="text" id="stSiteName" class="form-control" required value="${esc(s.site_name || 'طَفْرة')}" />
            </div>
            <div class="form-group">
              <label class="form-label">اسم المنصة (بالإنجليزية)</label>
              <input type="text" id="stSiteNameEn" class="form-control" dir="ltr" value="${esc(s.site_name_en || 'Tafra')}" />
            </div>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">الشعار اللفظي (Tagline)</label>
              <input type="text" id="stTagline" class="form-control" value="${esc(s.tagline || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">البريد الإلكتروني للتواصل</label>
              <input type="email" id="stEmail" class="form-control" dir="ltr" value="${esc(s.contact_email || '')}" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">العنوان العلوي الصغير (Hero Eyebrow)</label>
            <input type="text" id="stEyebrow" class="form-control" dir="ltr" value="${esc(s.hero_eyebrow || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">النص الترحيبي الفرعي (Hero Subtitle)</label>
            <textarea id="stHeroSub" class="form-control" rows="2">${esc(s.hero_subtitle || '')}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label">فقرة عن المنصة</label>
            <textarea id="stAbout" class="form-control" rows="3">${esc(s.about_text || '')}</textarea>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">رؤيتنا</label>
              <textarea id="stVision" class="form-control" rows="2">${esc(s.vision_text || '')}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">رسالتنا</label>
              <textarea id="stMission" class="form-control" rows="2">${esc(s.mission_text || '')}</textarea>
            </div>
          </div>

          <h4 style="font-size:14px;font-weight:800;margin:18px 0 10px;">روابط منصات التواصل الاجتماعي</h4>
          <div class="form-grid-3">
            <div class="form-group"><label class="form-label">YouTube</label><input type="url" id="socYoutube" class="form-control" dir="ltr" value="${esc(socials.youtube || '')}" /></div>
            <div class="form-group"><label class="form-label">Spotify</label><input type="url" id="socSpotify" class="form-control" dir="ltr" value="${esc(socials.spotify || '')}" /></div>
            <div class="form-group"><label class="form-label">Instagram</label><input type="url" id="socInstagram" class="form-control" dir="ltr" value="${esc(socials.instagram || '')}" /></div>
            <div class="form-group"><label class="form-label">TikTok</label><input type="url" id="socTiktok" class="form-control" dir="ltr" value="${esc(socials.tiktok || '')}" /></div>
            <div class="form-group"><label class="form-label">Facebook</label><input type="url" id="socFacebook" class="form-control" dir="ltr" value="${esc(socials.facebook || '')}" /></div>
            <div class="form-group"><label class="form-label">LinkedIn</label><input type="url" id="socLinkedin" class="form-control" dir="ltr" value="${esc(socials.linkedin || '')}" /></div>
          </div>

          <button type="submit" class="btn btn-primary" id="stSaveBtn" style="margin-top:8px;">حفظ الإعدادات والمزامنة</button>
        </form>
      </div>
    `;
  }

  window.saveSiteSettingsForm = async function (event) {
    event.preventDefault();
    const btn = document.getElementById('stSaveBtn');
    btn.disabled = true;
    const payload = {
      id: 1,
      site_name: document.getElementById('stSiteName').value.trim(),
      site_name_en: document.getElementById('stSiteNameEn').value.trim(),
      tagline: document.getElementById('stTagline').value.trim(),
      contact_email: document.getElementById('stEmail').value.trim(),
      hero_eyebrow: document.getElementById('stEyebrow').value.trim(),
      hero_subtitle: document.getElementById('stHeroSub').value.trim(),
      about_text: document.getElementById('stAbout').value.trim(),
      vision_text: document.getElementById('stVision').value.trim(),
      mission_text: document.getElementById('stMission').value.trim(),
      social_links: {
        youtube: document.getElementById('socYoutube').value.trim(),
        spotify: document.getElementById('socSpotify').value.trim(),
        instagram: document.getElementById('socInstagram').value.trim(),
        tiktok: document.getElementById('socTiktok').value.trim(),
        facebook: document.getElementById('socFacebook').value.trim(),
        linkedin: document.getElementById('socLinkedin').value.trim(),
      },
    };
    try {
      const { error } = await sb.from(cfg.TABLES.SITE_SETTINGS).upsert(payload, { onConflict: 'id' });
      if (error) throw error;
      adminState.settings = payload;
      showToast('تم حفظ الإعدادات وتحديث الموقع بنجاح');
    } catch (err) {
      showToast(err?.message || 'تعذر حفظ الإعدادات', 'error');
    } finally {
      btn.disabled = false;
    }
  };

  // ---------------------------------------------------------------------------
  // Global Search
  // ---------------------------------------------------------------------------
  window.handleGlobalSearch = function (query) {
    const dd = document.getElementById('globalSearchDropdown');
    const q = (query || '').trim().toLowerCase();
    if (!q) {
      dd.style.display = 'none';
      return;
    }
    const eps = adminState.episodes.filter((e) => `${e.title} ${e.guest_name}`.toLowerCase().includes(q)).slice(0, 4);
    const pts = adminState.partners.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 3);
    const subs = adminState.submissions.filter((s) => `${s.name} ${s.email} ${s.message}`.toLowerCase().includes(q)).slice(0, 3);
    const usrs = adminState.users.filter((u) => `${u.full_name} ${u.email}`.toLowerCase().includes(q)).slice(0, 3);

    if (eps.length + pts.length + subs.length + usrs.length === 0) {
      dd.innerHTML = `<div style="font-size:12px;color:var(--text-secondary);text-align:center;padding:10px;">لا توجد نتائج لـ "${esc(query)}"</div>`;
    } else {
      dd.innerHTML = [
        ...eps.map((e) => `<div style="padding:8px;border-radius:8px;cursor:pointer;font-size:12px;" onclick="openEpisodeModal('${e.id}');document.getElementById('globalSearchDropdown').style.display='none';">🎧 حلقة: <strong>${esc(e.title)}</strong></div>`),
        ...pts.map((p) => `<div style="padding:8px;border-radius:8px;cursor:pointer;font-size:12px;" onclick="navigateTo('partners');document.getElementById('globalSearchDropdown').style.display='none';">🤝 شريك: <strong>${esc(p.name)}</strong></div>`),
        ...subs.map((s) => `<div style="padding:8px;border-radius:8px;cursor:pointer;font-size:12px;" onclick="viewSubmissionModal('${s.id}');document.getElementById('globalSearchDropdown').style.display='none';">📥 طلب: <strong>${esc(s.name || s.email)}</strong></div>`),
        ...usrs.map((u) => `<div style="padding:8px;border-radius:8px;cursor:pointer;font-size:12px;" onclick="navigateTo('users');document.getElementById('globalSearchDropdown').style.display='none';">👤 مستخدم: <strong>${esc(u.full_name)}</strong></div>`),
      ].join('');
    }
    dd.style.display = 'block';
  };

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.topbar-search')) {
      const dd = document.getElementById('globalSearchDropdown');
      if (dd) dd.style.display = 'none';
    }
  });

  // ---------------------------------------------------------------------------
  // View Dispatcher
  // ---------------------------------------------------------------------------
  function renderCurrentView() {
    const container = document.getElementById('mainContent');
    if (!container) return;
    switch (adminState.currentRoute) {
      case 'dashboard': container.innerHTML = renderDashboardView(); break;
      case 'episodes': container.innerHTML = renderEpisodesView(); break;
      case 'partners': container.innerHTML = renderPartnersView(); break;
      case 'submissions': container.innerHTML = renderSubmissionsView(); break;
      case 'comments': container.innerHTML = renderCommentsView(); break;
      case 'users': container.innerHTML = renderUsersView(); break;
      case 'settings': container.innerHTML = renderSettingsView(); break;
      default: container.innerHTML = renderDashboardView();
    }
  }

  // ---------------------------------------------------------------------------
  // Zero-Flash Admin Auth Guard & Bootstrap
  // ---------------------------------------------------------------------------
  async function bootstrapAdmin() {
    try {
      const user = await auth.getCurrentUser();
      if (!user) {
        window.location.replace('login.html?redirect=admin');
        return;
      }

      const adminProfile = await auth.getAdminProfile(user.id);
      if (!adminProfile) {
        window.location.replace('login.html?redirect=admin');
        return;
      }

      adminState.user = user;
      adminState.adminProfile = adminProfile;
      updateTopbarMeta();
      await loadAllData();

      // Reveal dashboard ONLY after verified admin authorization
      const gate = document.getElementById('adminAuthGate');
      const shell = document.getElementById('appShell');
      if (gate) gate.style.display = 'none';
      if (shell) shell.style.display = 'flex';

      renderSidebar();
      renderCurrentView();
    } catch (err) {
      console.error('[Tafra Admin] Auth guard error:', err);
      window.location.replace('login.html?redirect=admin');
    }
  }

  bootstrapAdmin();
})();
