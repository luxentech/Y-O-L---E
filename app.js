// Mobile Menu Toggle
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

// Authentication and Profile
const AUTH_SESSION_KEY = 'tsv_auth_session';
const AUTH_USERS_KEY = 'tsv_auth_users';

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function getInitials(name) {
  const parts = String(name || 'مستخدم').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'TS';
  return parts.slice(0, 2).map((part) => part[0]).join('').toUpper();
}

function syncAuthUI() {
  const user = getCurrentUser();
  if (user) {
    let users = [];
    try { users = JSON.parse(localStorage.getItem(AUTH_USERS_KEY) || '[]'); } catch {}
    const latest = users.find((item) => item.email === user.email);
    if (latest?.status === 'معطل') {
      localStorage.removeItem(AUTH_SESSION_KEY);
      location.reload();
      return;
    }
  }
  const guestActions = document.getElementById('guestActions');
  const profileMenu = document.getElementById('profileMenu');
  const mobileGuestActions = document.getElementById('mobileGuestActions');
  const mobileProfileActions = document.getElementById('mobileProfileActions');

  if (guestActions) guestActions.classList.toggle('hidden', Boolean(user));
  if (profileMenu) profileMenu.classList.toggle('hidden', !user);
  if (mobileGuestActions) mobileGuestActions.classList.toggle('hidden', Boolean(user));
  if (mobileProfileActions) {
    mobileProfileActions.classList.toggle('hidden', !user);
    mobileProfileActions.classList.toggle('flex', Boolean(user));
  }

  if (!user) return;
  const profileNavName = document.getElementById('profileNavName');
  const profileAvatar = document.getElementById('profileAvatar');
  if (profileNavName) profileNavName.textContent = user.name;
  if (profileAvatar) profileAvatar.textContent = getInitials(user.name);
}

function toggleProfileMenu() {
  const dropdown = document.getElementById('profileDropdown');
  const button = document.getElementById('profileMenuButton');
  if (!dropdown || !button) return;
  const willOpen = dropdown.classList.contains('hidden');
  dropdown.classList.toggle('hidden', !willOpen);
  button.setAttribute('aria-expanded', String(willOpen));
}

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

function openProfileModal(tab = 'profile') {
  const modal = document.getElementById('profileModal');
  const user = getCurrentUser();
  closeProfileMenu();
  if (!modal) return;
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  document.getElementById('profileName').value = user.name || '';
  document.getElementById('profileAge').value = user.age || '';
  document.getElementById('profileEmail').value = user.email || '';
  document.getElementById('profilePhone').value = user.phone || '';

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
  switchProfileTab(tab);
}

function closeProfileModal() {
  const modal = document.getElementById('profileModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  document.body.style.overflow = '';
}

function handleProfileBackdropClick(event) {
  if (event.target === document.getElementById('profileModal')) closeProfileModal();
}

function switchProfileTab(tab) {
  const tabs = document.querySelectorAll('[data-profile-tab]');
  tabs.forEach((button) => button.classList.toggle('is-active', button.dataset.profileTab === tab));
  ['profile', 'watched', 'saved'].forEach((name) => {
    const panel = document.getElementById(`profileTab${name.charAt(0).toUpperCase()}${name.slice(1)}`);
    if (panel) panel.classList.toggle('hidden', name !== tab);
  });

  const titles = { profile: 'الملف الشخصي', watched: 'البودكاستات اللي شفتها', saved: 'البودكاستات المحفوظة' };
  const title = document.getElementById('profileModalTitle');
  if (title) title.textContent = titles[tab];
  if (tab === 'watched') renderProfilePodcastList('watched');
  if (tab === 'saved') renderProfilePodcastList('saved');
}

function renderProfilePodcastList(type) {
  const user = getCurrentUser();
  const list = document.getElementById(type === 'watched' ? 'watchedPodcastsList' : 'savedPodcastsList');
  if (!list || !user) return;
  const items = type === 'watched' ? (user.watched || []) : (user.saved || []);

  list.innerHTML = items.length
    ? items.map((item) => `<div class="profile-podcast-row"><span>${item}</span></div>`).join('')
    : `<div class="profile-podcast-row justify-center text-center">${type === 'watched' ? 'لم تشاهد أي بودكاستات بعد.' : 'لا توجد بودكاستات محفوظة بعد.'}</div>`;
}

function saveProfile(event) {
  event.preventDefault();
  const currentUser = getCurrentUser();
  if (!currentUser) return;

  const updated = {
    ...currentUser,
    name: document.getElementById('profileName').value.trim(),
    age: Number(document.getElementById('profileAge').value),
    email: document.getElementById('profileEmail').value.trim().toLowerCase(),
    phone: document.getElementById('profilePhone').value.trim(),
  };

  let users = [];
  try {
    users = JSON.parse(localStorage.getItem(AUTH_USERS_KEY) || '[]');
  } catch {
    users = [];
  }
  users = users.map((user) => user.email === currentUser.email ? updated : user);
  localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(updated));
  syncAuthUI();
  triggerFeedback('تم حفظ تعديلات الملف الشخصي');
}

function logoutUser() {
  localStorage.removeItem(AUTH_SESSION_KEY);
  closeProfileMenu();
  syncAuthUI();
  triggerFeedback('تم تسجيل الخروج بنجاح');
}

syncAuthUI();

function syncPublicSettings() {
  const state = loadAdminContent();
  const pages = state.pagesContent || {};
  const settings = state.settings || {};

  if (pages.heroTitle) {
    const heroTitle = document.querySelector('.anim-tagline > p.font-en');
    if (heroTitle) heroTitle.textContent = pages.heroTitle;
  }
  if (pages.heroSubtitle) {
    const subtitle = document.querySelector('.anim-subtitle');
    if (subtitle) subtitle.textContent = pages.heroSubtitle;
  }
  if (pages.aboutText) {
    const aboutSection = document.querySelector('#about');
    const aboutParagraphs = aboutSection?.querySelectorAll(':scope > .about-card > p');
    if (aboutParagraphs?.[1]) aboutParagraphs[1].textContent = pages.aboutText;
  }
  if (pages.contactEmail) {
    const contactFooter = document.querySelector('#contact');
    if (contactFooter) {
      contactFooter.dataset.email = pages.contactEmail;
    }
  }
  if (settings.platformName) {
    document.title = `${settings.platformName} | Your Voice. Your Story.`;
  }
  if (settings.arabicName) {
    const brandName = document.querySelector('.brand-name, a[title] span.font-en');
    // Keep existing brand visual; sync only title attributes and footer.
  }
}

syncPublicSettings();

function syncPublicLiveCard() {
  const state = loadAdminContent();
  const stream = (state.liveStreams || []).find((item) => item.status === 'مباشر الآن');
  const card = document.querySelector('.live-card');
  if (!card) return;
  card.classList.toggle('hidden', !stream);
  if (!stream) return;
  const title = card.querySelector('h2');
  if (title) title.textContent = stream.title || 'البث المباشر';
}

function enterCurrentLive() {
  window.location.href = 'LivePodcastPage.html';
}

syncPublicLiveCard();

// Story Modal Controls
const storyModal = document.getElementById('storyModal');
const storyForm = document.getElementById('storyForm');
const storyFormContainer = document.getElementById('storyFormContainer');
const storySuccessContainer = document.getElementById('storySuccessContainer');
const welcomeHeading = document.getElementById('welcomeHeading');
const confirmationMessage = document.getElementById('confirmationMessage');

function openStoryModal() {
  if (!storyModal) return;
  if (storyForm) storyForm.reset();
  if (storyFormContainer) storyFormContainer.classList.remove('hidden');
  if (storySuccessContainer) storySuccessContainer.classList.add('hidden');

  storyModal.classList.remove('hidden');
  storyModal.classList.add('flex');
  document.body.style.overflow = 'hidden';
}

function closeStoryModal() {
  if (!storyModal) return;
  storyModal.classList.add('hidden');
  storyModal.classList.remove('flex');
  document.body.style.overflow = '';
}

function handleModalBackdropClick(event) {
  if (event.target === storyModal) {
    closeStoryModal();
  }
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const profileModal = document.getElementById('profileModal');
    if (profileModal && !profileModal.classList.contains('hidden')) {
      closeProfileModal();
      return;
    }
    const podcastsModal = document.getElementById('podcastsModal');
    if (podcastsModal && !podcastsModal.classList.contains('hidden')) {
      closePodcastsModal();
      return;
    }
    const podcastRequestModal = document.getElementById('podcastRequestModal');
    if (podcastRequestModal && !podcastRequestModal.classList.contains('hidden')) {
      closePodcastRequestModal();
      return;
    }
  }

  if (event.key === 'Escape' && storyModal && !storyModal.classList.contains('hidden')) {
    closeStoryModal();
  }
});

function handleStorySubmit(event) {
  event.preventDefault();

  const nameInput = document.getElementById('senderName');
  const name = nameInput ? nameInput.value.trim() : '';

  if (welcomeHeading) {
    welcomeHeading.textContent = name
      ? `أهلاً بك يا ${name} في THANAWeya Voice!`
      : 'أهلاً بك في THANAWeya Voice!';
  }

  if (confirmationMessage) {
    confirmationMessage.textContent =
      'تم إرسال الموضوع إلى المدير وسيتم مراجعتها والتواصل معك قريبًا.';
  }

  if (storyFormContainer) storyFormContainer.classList.add('hidden');
  if (storySuccessContainer) storySuccessContainer.classList.remove('hidden');
}

// Podcast Request Modal
const podcastRequestModal = document.getElementById('podcastRequestModal');
const podcastRequestForm = document.getElementById('podcastRequestForm');
const podcastRequestFormContainer = document.getElementById('podcastRequestFormContainer');
const podcastRequestSuccess = document.getElementById('podcastRequestSuccess');

function openPodcastRequestModal() {
  if (!podcastRequestModal) return;
  if (podcastRequestForm) podcastRequestForm.reset();
  if (podcastRequestFormContainer) podcastRequestFormContainer.classList.remove('hidden');
  if (podcastRequestSuccess) podcastRequestSuccess.classList.add('hidden');

  podcastRequestModal.classList.remove('hidden');
  podcastRequestModal.classList.add('flex');
  document.body.style.overflow = 'hidden';
}

function closePodcastRequestModal() {
  if (!podcastRequestModal) return;
  podcastRequestModal.classList.add('hidden');
  podcastRequestModal.classList.remove('flex');
  document.body.style.overflow = '';
}

function handlePodcastRequestBackdropClick(event) {
  if (event.target === podcastRequestModal) {
    closePodcastRequestModal();
  }
}

function handlePodcastRequestSubmit(event) {
  event.preventDefault();
  const request = {
    id: 'request-' + Date.now(),
    name: document.getElementById('requestName')?.value.trim(),
    phone: document.getElementById('requestPhone')?.value.trim(),
    title: document.getElementById('requestPodcastTitle')?.value.trim(),
    topic: document.getElementById('requestPodcastTopic')?.value.trim(),
    speakers: document.getElementById('requestSpeakers')?.value.trim(),
    format: document.getElementById('requestFormat')?.value,
    status: 'جديد',
    createdAt: new Date().toISOString()
  };
  try {
    const state = JSON.parse(localStorage.getItem('thanaweya_sv_clean_v1') || '{}');
    state.podcastRequests = [...(state.podcastRequests || []), request];
    localStorage.setItem('thanaweya_sv_clean_v1', JSON.stringify(state));
  } catch {}
  if (podcastRequestFormContainer) podcastRequestFormContainer.classList.add('hidden');
  if (podcastRequestSuccess) podcastRequestSuccess.classList.remove('hidden');
}

// Previous Podcasts
function loadAdminContent() {
  try {
    return JSON.parse(localStorage.getItem('thanaweya_sv_clean_v1') || '{}');
  } catch {
    return {};
  }
}

const adminContent = loadAdminContent();
const episodePodcasts = (adminContent.episodes || [])
  .filter((episode) => episode.status === 'منشورة')
  .map((episode) => ({
    id: episode.id,
    type: 'episode',
    title: episode.title,
    speakers: [episode.hostName, ...(Array.isArray(episode.guests)
      ? episode.guests.map((guest) => typeof guest === 'string' ? guest : guest.name).filter(Boolean)
      : [])],
    image: episode.cover || '',
    duration: episode.duration || '00:00',
    likes: String(episode.likes || 0),
    comments: (adminContent.comments || []).filter((comment) => comment.episodeId === episode.id).length,
    views: String(episode.views || 0),
  }));
const directPodcasts = (adminContent.podcasts || [])
  .filter((podcast) => podcast.status === 'منشور')
  .map((podcast) => ({
    id: podcast.id,
    type: 'podcast',
    title: podcast.title,
    speakers: [podcast.hostName, podcast.guestName].filter(Boolean),
    image: podcast.cover || '',
    videoLink: podcast.videoLink || '',
    hostName: podcast.hostName || '',
    guestName: podcast.guestName || '',
    description: podcast.description || '',
    duration: '00:00',
    likes: String(podcast.likes || 0),
    comments: (podcast.comments || []).length,
    views: String(podcast.views || 0),
  }));
const podcasts = [...directPodcasts, ...episodePodcasts];

function createPodcastCard(podcast) {
  return `
    <article class="podcast-card">
      <div class="podcast-cover">
        <img src="${podcast.image}" alt="${podcast.title}" loading="lazy" />
        <span class="podcast-duration">${podcast.duration}</span>
      </div>
      <div class="p-5" dir="rtl">
        <h3 class="text-lg font-extrabold text-midnightInk leading-snug mb-2">${podcast.title}</h3>
        <p class="text-sm text-slateBody font-bold mb-4">
          <span class="text-electricBlue">المتحدثون:</span>
          ${podcast.speakers.join(' • ')}
        </p>
        <div class="flex items-center justify-between gap-3 mb-5 text-slateBody">
          <span class="inline-flex items-center gap-1.5 text-xs font-bold" title="الإعجابات">
            <svg class="w-4 h-4 text-accentOrange" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
            ${podcast.likes}
          </span>
          <span class="inline-flex items-center gap-1.5 text-xs font-bold" title="التعليقات">
            <svg class="w-4 h-4 text-electricBlue" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 15a4 4 0 01-4 4H8l-5 3V7a4 4 0 014-4h10a4 4 0 014 4v8z"/>
            </svg>
            ${podcast.comments}
          </span>
          <span class="inline-flex items-center gap-1.5 text-xs font-bold" title="المشاهدات">
            <svg class="w-4 h-4 text-primaryBlue" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/>
              <circle cx="12" cy="12" r="3" stroke-width="2"/>
            </svg>
            ${podcast.views}
          </span>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="podcast-entry flex-1" onclick="enterPodcast('${podcast.id}', '${podcast.title}')">
            الدخول للبودكاست
          </button>
          <button type="button" onclick="toggleSavedPodcast('${podcast.title}')" class="podcast-save-btn" title="حفظ البودكاست" aria-label="حفظ البودكاست">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-4-7 4V5z"/></svg>
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderPodcasts() {
  const podcastGrid = document.getElementById('podcastGrid');
  const allPodcastsGrid = document.getElementById('allPodcastsGrid');
  const showMoreWrapper = document.getElementById('showMoreWrapper');

  if (podcastGrid) {
    podcastGrid.innerHTML = podcasts.length
      ? podcasts.slice(0, 6).map(createPodcastCard).join('')
      : `
        <div class="podcasts-empty md:col-span-2 lg:col-span-3">
          <span class="podcasts-empty-icon" aria-hidden="true">
            <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 9v6m4-8v10m4-13v16m4-13v10m4-8v6"/>
            </svg>
          </span>
          <p>لا توجد بودكاستات سابقة حاليًا.</p>
        </div>
      `;
  }
  if (allPodcastsGrid) {
    allPodcastsGrid.innerHTML = podcasts.map(createPodcastCard).join('');
  }
  if (showMoreWrapper) {
    showMoreWrapper.classList.toggle('hidden', podcasts.length <= 6);
    showMoreWrapper.classList.toggle('flex', podcasts.length > 6);
  }
}

function openPodcastsModal() {
  const modal = document.getElementById('podcastsModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
}

function closePodcastsModal() {
  const modal = document.getElementById('podcastsModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  document.body.style.overflow = '';
}

function handlePodcastsBackdropClick(event) {
  if (event.target === document.getElementById('podcastsModal')) {
    closePodcastsModal();
  }
}

function updateUserPodcastList(type, title) {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'login.html';
    return;
  }

  const key = type === 'saved' ? 'saved' : 'watched';
  const items = Array.isArray(user[key]) ? user[key] : [];
  const updated = items.includes(title) ? items : [...items, title];
  const updatedUser = { ...user, [key]: updated };

  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(updatedUser));
  let users = [];
  try {
    users = JSON.parse(localStorage.getItem(AUTH_USERS_KEY) || '[]');
  } catch {
    users = [];
  }
  users = users.map((item) => item.email === user.email ? updatedUser : item);
  localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
  syncAuthUI();
}

function toggleSavedPodcast(title) {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'login.html';
    return;
  }
  const saved = Array.isArray(user.saved) ? user.saved : [];
  const isSaved = saved.includes(title);
  const updatedSaved = isSaved ? saved.filter((item) => item !== title) : [...saved, title];
  const updatedUser = { ...user, saved: updatedSaved };
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(updatedUser));

  let users = [];
  try {
    users = JSON.parse(localStorage.getItem(AUTH_USERS_KEY) || '[]');
  } catch {
    users = [];
  }
  users = users.map((item) => item.email === user.email ? updatedUser : item);
  localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
  triggerFeedback(isSaved ? 'تمت إزالة البودكاست من المحفوظة' : 'تم حفظ البودكاست');
}

function enterPodcast(id, title) {
  updateUserPodcastList('watched', title);
  const podcast = podcasts.find((item) => item.id === id);
  if (!podcast) {
    triggerFeedback('البودكاست غير متاح');
    return;
  }
  openPodcastPreview(podcast);
}

function openPodcastPreview(podcast) {
  let overlay = document.getElementById('publicPodcastPreview');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'publicPodcastPreview';
    overlay.innerHTML = `
      <div class="public-podcast-backdrop" data-close-preview>
        <section class="public-podcast-modal" role="dialog" aria-modal="true" aria-label="معاينة البودكاست">
          <button type="button" class="public-podcast-close" data-close-preview aria-label="إغلاق">✕</button>
          <div class="public-podcast-media" id="publicPodcastMedia"></div>
          <div class="public-podcast-info">
            <span class="public-podcast-eyebrow">البودكاست</span>
            <h2 id="publicPodcastTitle"></h2>
            <p id="publicPodcastSpeakers"></p>
            <p id="publicPodcastDescription"></p>
          </div>
        </section>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  document.getElementById('publicPodcastTitle').textContent = podcast.title || 'البودكاست';
  document.getElementById('publicPodcastSpeakers').textContent = podcast.speakers?.length
    ? podcast.speakers.join(' • ')
    : '';
  document.getElementById('publicPodcastDescription').textContent = podcast.description || '';

  const media = document.getElementById('publicPodcastMedia');
  const videoUrl = podcast.videoLink || '';
  const driveIdMatch = videoUrl.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i)
    || videoUrl.match(/[?&]id=([^&#]+)/i);
  if (/drive\.google\.com/i.test(videoUrl) && driveIdMatch?.[1]) {
    media.innerHTML = `<iframe src="https://drive.google.com/file/d/${driveIdMatch[1]}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
  } else if (videoUrl) {
    media.innerHTML = `<video controls controlsList="nodownload" disablePictureInPicture src="${videoUrl.replace(/"/g, '&quot;')}"></video>`;
  } else if (podcast.image) {
    media.innerHTML = `<img src="${podcast.image.replace(/"/g, '&quot;')}" alt="${(podcast.title || 'البودكاست').replace(/"/g, '&quot;')}">`;
  } else {
    media.innerHTML = '<div class="public-podcast-empty">لا يوجد فيديو مضاف لهذا البودكاست</div>';
  }

  overlay.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  overlay.querySelectorAll('[data-close-preview]').forEach((element) => {
    element.onclick = () => {
      overlay.classList.remove('is-open');
      document.body.style.overflow = '';
      media.innerHTML = '';
    };
  });
}


renderPodcasts();

// Feedback Toast
let toastTimeout;
function triggerFeedback(msg) {
  const toast = document.getElementById('lightToast');
  const text = document.getElementById('lightToastText');
  if (!toast || !text) return;

  text.textContent = msg;

  toast.classList.remove('opacity-0', 'translate-y-4');
  toast.classList.add('opacity-100', 'translate-y-0');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('opacity-100', 'translate-y-0');
    toast.classList.add('opacity-0', 'translate-y-4');
  }, 3200);
}

// Active Nav Link on Scroll
(function initActiveNavSync() {
  const navLinks = document.querySelectorAll('header nav a.nav-item-link');
  const sections = ['home', 'about', 'discover']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if (!navLinks.length || !sections.length) return;

  function updateActiveLink() {
    const scrollPos = window.scrollY + 180;
    let currentId = 'home';

    sections.forEach((sec) => {
      if (scrollPos >= sec.offsetTop) {
        currentId = sec.id;
      }
    });

    navLinks.forEach((link) => {
      const href = link.getAttribute('href') || '';
      const isMatch = href === `#${currentId}`;
      link.classList.toggle('is-active', isMatch);
    });
  }

  window.addEventListener('scroll', updateActiveLink, { passive: true });
  updateActiveLink();
})();

// Cursor-Reactive Spotlight & Fine Acoustic Frequency Lines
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
    const dx = e.clientX - targetMouseX;
    const dy = e.clientY - targetMouseY;
    mouseVelocity = Math.min(Math.hypot(dx, dy) * 0.15, 18);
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
    const count = width < 640 ? 18 : 32;
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 2 + 1,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -Math.random() * 0.25 - 0.05,
        alpha: Math.random() * 0.35 + 0.12,
        isOrange: i % 3 === 0,
      });
    }
  }

  const waves = [
    { amp: 24, freq: 0.0026, speed: 0.018, yRatio: 0.47, color: 'rgba(22, 119, 255, 0.16)', width: 1.25 },
    { amp: 18, freq: 0.0038, speed: -0.014, yRatio: 0.50, color: 'rgba(0, 174, 239, 0.18)', width: 1.1 },
    { amp: 21, freq: 0.0031, speed: 0.012, yRatio: 0.53, color: 'rgba(255, 138, 50, 0.16)', width: 1.2 },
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

        const distToMouse = Math.abs(x - currentMouseX);
        const cursorBoost = Math.max(0, 1 - distToMouse / 320) * (8 + mouseVelocity);

        const y =
          baseY +
          Math.sin(x * w.freq + time * w.speed + idx * 1.4) *
            (w.amp + cursorBoost) *
            Math.pow(edgeFade, 1.3);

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
      ctx.fillStyle = m.isOrange
        ? `rgba(255, 138, 50, ${m.alpha})`
        : `rgba(22, 119, 255, ${m.alpha})`;
      ctx.fill();
    });

    requestAnimationFrame(render);
  }

  window.addEventListener('resize', () => {
    resize();
    createMotes();
  });

  window.addEventListener('load', () => {
    resize();
    createMotes();
    render();
  });
})();