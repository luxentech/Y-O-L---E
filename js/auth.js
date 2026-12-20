// =============================================================================
// Tafra (طَفْرة) Podcast Platform — Supabase Auth Controller (login.html)
// =============================================================================
(function () {
  const sb = window.tafraSupabase;
  const cfg = window.TAFRA_CONFIG;
  const utils = window.TafraUtils;
  const auth = window.TafraAuthHelper;

  if (!sb || !cfg || !utils) return;

  const params = new URLSearchParams(window.location.search);
  const redirectTarget = params.get('redirect') === 'admin' ? 'admin' : 'index';
  const REMEMBER_KEY = 'tafra_remember_email';
  const ADMIN_ALIAS_EMAIL = 'luxentech9@gmail.com';

  function resolveLoginIdentifier(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    if (!trimmed.includes('@') && trimmed.toLowerCase() === 'admin') {
      return ADMIN_ALIAS_EMAIL;
    }
    return trimmed.toLowerCase();
  }

  const modeSwitch = document.getElementById('modeSwitch');
  const tabLogin = document.getElementById('tabLogin');
  const tabSignup = document.getElementById('tabSignup');
  const loginPanel = document.getElementById('loginPanel');
  const signupPanel = document.getElementById('signupPanel');
  const loginAlert = document.getElementById('loginAlert');
  const signupAlert = document.getElementById('signupAlert');

  function setActiveMode(mode) {
    const isLogin = mode === 'login';
    modeSwitch.dataset.mode = mode;
    tabLogin.classList.toggle('active', isLogin);
    tabSignup.classList.toggle('active', !isLogin);
    tabLogin.setAttribute('aria-selected', String(isLogin));
    tabSignup.setAttribute('aria-selected', String(!isLogin));
    loginPanel.classList.toggle('active', isLogin);
    signupPanel.classList.toggle('active', !isLogin);
  }

  tabLogin.addEventListener('click', () => setActiveMode('login'));
  tabSignup.addEventListener('click', () => setActiveMode('signup'));
  document.getElementById('toSignupLink').addEventListener('click', () => setActiveMode('signup'));
  document.getElementById('toLoginLink').addEventListener('click', () => setActiveMode('login'));

  if (params.get('tab') === 'signup') setActiveMode('signup');

  // Password visibility toggles
  const EYE_OPEN_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';

  document.querySelectorAll('.eye-toggle').forEach((button) => {
    button.innerHTML = EYE_OPEN_SVG;
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.target);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.innerHTML = show ? EYE_OFF_SVG : EYE_OPEN_SVG;
    });
  });

  // Password strength meter
  const signupPassword = document.getElementById('signupPassword');
  const strengthSegments = [...document.querySelectorAll('#strengthSegments .strength-seg')];
  const strengthCaption = document.getElementById('strengthCaption');
  signupPassword.addEventListener('input', () => {
    const value = signupPassword.value;
    let score = 0;
    if (value.length >= 8) score++;
    if (/[A-Z]/.test(value)) score++;
    if (/[0-9]/.test(value)) score++;
    if (/[^A-Za-z0-9]/.test(value)) score++;
    const colors = ['rgba(148,163,184,.18)', '#fb7185', '#f97316', '#facc15', '#14b8a6'];
    const labels = ['قوة كلمة المرور', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية جدًا'];
    strengthSegments.forEach((seg, idx) => {
      seg.style.backgroundColor = idx < score ? colors[score] : colors[0];
    });
    strengthCaption.textContent = labels[score];
  });

  function showAlert(el, type, message) {
    el.className = `alert-box show ${type}`;
    el.textContent = message;
  }

  function clearAlert(el) {
    el.className = 'alert-box';
    el.textContent = '';
  }

  function setFieldState(input, errorEl, message) {
    input.classList.toggle('is-invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    errorEl.textContent = message || '';
  }

  function setButtonLoading(btn, loading, idleText, loadingText) {
    btn.disabled = loading;
    btn.innerHTML = loading
      ? `<span class="btn-spinner" aria-hidden="true"></span><span>${loadingText}</span>`
      : idleText;
  }

  // Restore remembered email
  const rememberedEmail = localStorage.getItem(REMEMBER_KEY);
  if (rememberedEmail) {
    document.getElementById('loginEmail').value = rememberedEmail;
    document.getElementById('rememberMe').checked = true;
  }

  if (redirectTarget === 'admin') {
    showAlert(loginAlert, 'info', 'هذه الصفحة مخصصة للمشرفين. سجّل الدخول بحساب مدير للوصول إلى لوحة التحكم.');
  }

  // Check if user is already authenticated
  (async function checkExistingSession() {
    const user = await auth.getCurrentUser();
    if (!user) return;
    const adminProfile = await auth.getAdminProfile(user.id);
    if (redirectTarget === 'admin') {
      if (adminProfile) {
        window.location.replace('admin.html');
      } else {
        showAlert(loginAlert, 'error', 'حسابك الحالي لا يملك صلاحيات إدارة. سجّل الدخول بحساب مشرف أو عُد للموقع.');
      }
      return;
    }
    if (params.get('stay') !== '1') {
      // Allow user to stay only when explicitly asked
      window.location.replace(adminProfile ? 'admin.html' : 'index.html');
    }
  })();

  // Forgot password -> real Supabase resetPasswordForEmail
  document.getElementById('forgotPasswordBtn').addEventListener('click', async () => {
    const emailInput = document.getElementById('loginEmail');
    const emailError = document.getElementById('loginEmailError');
    const email = resolveLoginIdentifier(emailInput.value);
    clearAlert(loginAlert);

    if (!utils.isValidEmail(email)) {
      setFieldState(emailInput, emailError, 'اكتب بريدك الإلكتروني أولاً لنرسل لك رابط الاستعادة.');
      emailInput.focus();
      return;
    }
    setFieldState(emailInput, emailError, '');

    const btn = document.getElementById('forgotPasswordBtn');
    btn.disabled = true;
    try {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login.html`,
      });
      if (error) throw error;
      showAlert(
        loginAlert,
        'success',
        'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني. تفحّص صندوق الوارد أو الرسائل غير المرغوب فيها.'
      );
    } catch (err) {
      showAlert(loginAlert, 'error', utils.translateAuthError(err));
    } finally {
      btn.disabled = false;
    }
  });

  // Login submit -> signInWithPassword
  document.getElementById('loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAlert(loginAlert);

    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    const emailError = document.getElementById('loginEmailError');
    const passwordError = document.getElementById('loginPasswordError');
    const submitBtn = document.getElementById('loginSubmitBtn');

    const rawIdentifier = emailInput.value.trim();
    const email = resolveLoginIdentifier(rawIdentifier);
    const password = passwordInput.value;
    let valid = true;

    if (!utils.isValidEmail(email)) {
      setFieldState(emailInput, emailError, 'البريد الإلكتروني أو اسم المستخدم غير صحيح.');
      valid = false;
    } else setFieldState(emailInput, emailError, '');

    if (!password) {
      setFieldState(passwordInput, passwordError, 'يرجى إدخال كلمة المرور.');
      valid = false;
    } else setFieldState(passwordInput, passwordError, '');
    if (!valid) return;

    setButtonLoading(submitBtn, true, 'تسجيل الدخول', 'جاري التحقق...');

    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;

      const user = data?.user;
      if (!user) throw new Error('تعذر استرجاع بيانات الحساب.');

      // Ensure user is not disabled in tafra_user_profiles
      const { data: profile } = await sb
        .from(cfg.TABLES.USER_PROFILES)
        .select('full_name, status')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.status === 'disabled') {
        await sb.auth.signOut();
        showAlert(loginAlert, 'error', 'تم تعطيل هذا الحساب من قِبل الإدارة.');
        setButtonLoading(submitBtn, false, 'تسجيل الدخول', 'جاري التحقق...');
        return;
      }

      if (document.getElementById('rememberMe').checked) {
        localStorage.setItem(REMEMBER_KEY, rawIdentifier);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }

      const adminProfile = await auth.getAdminProfile(user.id);

      if (redirectTarget === 'admin' && !adminProfile) {
        showAlert(loginAlert, 'error', 'هذا الحساب لا يملك صلاحية الوصول إلى لوحة التحكم الإدارية.');
        setButtonLoading(submitBtn, false, 'تسجيل الدخول', 'جاري التحقق...');
        return;
      }

      const displayName = adminProfile?.full_name || profile?.full_name || user.user_metadata?.full_name || 'بك';
      showAlert(loginAlert, 'success', `تم تسجيل الدخول بنجاح، أهلًا ${displayName} في طَفْرة!`);

      setTimeout(() => {
        window.location.href = adminProfile ? 'admin.html' : 'index.html';
      }, 500);
    } catch (err) {
      showAlert(loginAlert, 'error', utils.translateAuthError(err));
      setButtonLoading(submitBtn, false, 'تسجيل الدخول', 'جاري التحقق...');
    }
  });

  // Signup submit -> supabase.auth.signUp (handles email confirmation cleanly!)
  document.getElementById('signupForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAlert(signupAlert);

    const nameInput = document.getElementById('fullName');
    const ageInput = document.getElementById('ageInput');
    const emailInput = document.getElementById('signupEmail');
    const phoneInput = document.getElementById('phoneInput');
    const passwordInput = document.getElementById('signupPassword');
    const confirmInput = document.getElementById('confirmPassword');
    const termsInput = document.getElementById('termsCheckbox');
    const submitBtn = document.getElementById('signupSubmitBtn');

    const name = nameInput.value.trim();
    const age = Number(ageInput.value);
    const email = emailInput.value.trim().toLowerCase();
    const phone = phoneInput.value.trim();
    const password = passwordInput.value;
    let valid = true;

    setFieldState(nameInput, document.getElementById('fullNameError'), name.length >= 2 ? '' : 'يرجى إدخال الاسم الكامل.');
    if (name.length < 2) valid = false;

    setFieldState(
      ageInput,
      document.getElementById('ageError'),
      Number.isInteger(age) && age >= 10 && age <= 100 ? '' : 'العمر يجب أن يكون من 10 إلى 100.'
    );
    if (!Number.isInteger(age) || age < 10 || age > 100) valid = false;

    setFieldState(
      emailInput,
      document.getElementById('signupEmailError'),
      utils.isValidEmail(email) ? '' : 'البريد الإلكتروني غير صحيح.'
    );
    if (!utils.isValidEmail(email)) valid = false;

    setFieldState(phoneInput, document.getElementById('phoneError'), phone.length >= 8 ? '' : 'يرجى إدخال رقم هاتف صحيح.');
    if (phone.length < 8) valid = false;

    setFieldState(
      passwordInput,
      document.getElementById('signupPasswordError'),
      password.length >= 8 ? '' : 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
    );
    if (password.length < 8) valid = false;

    setFieldState(
      confirmInput,
      document.getElementById('confirmPasswordError'),
      confirmInput.value === password ? '' : 'كلمتا المرور غير متطابقتين.'
    );
    if (confirmInput.value !== password) valid = false;

    document.getElementById('termsError').textContent = termsInput.checked
      ? ''
      : 'يرجى الموافقة على شروط الاستخدام وسياسة الخصوصية.';
    if (!termsInput.checked) valid = false;

    if (!valid) return;

    setButtonLoading(submitBtn, true, 'إنشاء حساب', 'جاري إنشاء الحساب...');

    try {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/login.html`,
          data: {
            full_name: name,
            phone,
            age,
          },
        },
      });
      if (error) throw error;

      // Case 1: Email confirmation is enabled -> user exists, session is null
      if (data?.user && !data?.session) {
        showAlert(
          signupAlert,
          'info',
          'تم إنشاء حسابك بنجاح! أرسلنا رسالة تأكيد إلى بريدك الإلكتروني — يرجى فتحها وتأكيد الحساب (وتفقّد مجلد الرسائل غير المرغوب فيها Spam) ثم تسجيل الدخول.'
        );
        document.getElementById('signupForm').reset();
        strengthSegments.forEach((seg) => (seg.style.backgroundColor = 'rgba(148,163,184,.18)'));
        strengthCaption.textContent = 'قوة كلمة المرور';
        setButtonLoading(submitBtn, false, 'إنشاء حساب', 'جاري إنشاء الحساب...');
        return;
      }

      // Case 2: Instant session (email confirmation disabled)
      showAlert(signupAlert, 'success', 'أهلًا بيك في طَفْرة! تم إنشاء حسابك بنجاح، جاري تحويلك...');
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 600);
    } catch (err) {
      showAlert(signupAlert, 'error', utils.translateAuthError(err));
      setButtonLoading(submitBtn, false, 'إنشاء حساب', 'جاري إنشاء الحساب...');
    }
  });
})();
