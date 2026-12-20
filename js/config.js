// =============================================================================
// Tafra (طَفْرة) Podcast Platform — Centralized Public Client Configuration
// Static Vercel Deployment: ONLY public URL & anon key (NEVER service_role).
// =============================================================================
window.TAFRA_CONFIG = Object.freeze({
  SUPABASE_URL: 'https://uhjstvlhlkcewmquhrnj.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVoanN0dmxobGtjZXdtcXVocm5qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUzNzU3MDUsImV4cCI6MjExMDk1MTcwNX0.XpTZ-mxoY89WDcQ4dYzubev65hcxFOJ67iK7ikoVNuA',
  SITE_NAME: 'طَفْرة',
  SITE_NAME_EN: 'Tafra',
  TAGLINE: 'قصص ملهمة .. من ناس صنعت الفرق',
  BUCKETS: Object.freeze({
    EPISODE_THUMBNAILS: 'tafra-episode-thumbnails',
    PARTNER_LOGOS: 'tafra-partner-logos',
  }),
  TABLES: Object.freeze({
    ADMIN_PROFILES: 'tafra_admin_profiles',
    USER_PROFILES: 'tafra_user_profiles',
    EPISODES: 'tafra_episodes',
    PARTNERS: 'tafra_partners',
    SUBMISSIONS: 'tafra_submissions',
    SITE_SETTINGS: 'tafra_site_settings',
    COMMENTS: 'tafra_episode_comments',
    ACTIVITY: 'tafra_user_episode_activity',
  }),
  RPCS: Object.freeze({
    INCREMENT_VIEWS: 'tafra_increment_episode_views',
    TOGGLE_LIKE: 'tafra_toggle_episode_like',
    IS_ADMIN: 'tafra_is_admin',
  }),
  CATEGORIES: Object.freeze([
    'قصص النجاح',
    'ريادة الأعمال',
    'التكنولوجيا',
    'التعليم',
    'الإبداع',
    'التطوير الشخصي',
    'الحياة والمجتمع',
    'التجارب الإنسانية',
  ]),
  PARTNER_TIERS: Object.freeze({
    strategic: 'شريك استراتيجي',
    gold: 'شريك ذهبي',
    silver: 'شريك فضي',
    media: 'شريك إعلامي',
    community: 'شريك مجتمعي',
    partner: 'شريك',
  }),
  SUBMISSION_TYPES: Object.freeze({
    story_nomination: 'ترشيح قصة / ضيف',
    podcast_request: 'طلب بودكاست',
    partner_inquiry: 'طلب شراكة',
    contact: 'رسالة تواصل',
    newsletter: 'النشرة البريدية',
  }),
});
