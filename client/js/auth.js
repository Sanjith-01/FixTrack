import {
  apiFetch,
  formatPhoneIndia,
  getStoredToken,
  setButtonLoading,
  setStoredToken,
  showToast,
} from './ui.js';

const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authError = document.getElementById('auth-error');
const fillDemoBtn = document.getElementById('fill-demo-btn');

const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const loginSubmit = document.getElementById('login-submit');
const registerSubmit = document.getElementById('register-submit');
const regPhone = document.getElementById('reg-phone');
const regPassword = document.getElementById('reg-password');

if (getStoredToken()) {
  window.location.replace('dashboard.html');
}

const setFieldError = (inputId, message) => {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(`${inputId}-error`);
  if (input) input.classList.toggle('is-invalid', Boolean(message));
  if (errorEl) errorEl.textContent = message || '';
};

const clearAllFieldErrors = () => {
  document.querySelectorAll('.field-error').forEach((el) => {
    el.textContent = '';
  });
  document.querySelectorAll('.is-invalid').forEach((el) => {
    el.classList.remove('is-invalid');
  });
};

const showBannerError = (message) => {
  authError.textContent = message;
  authError.classList.remove('hidden');
};

const clearBannerError = () => {
  authError.textContent = '';
  authError.classList.add('hidden');
};

const switchTab = (mode) => {
  clearBannerError();
  clearAllFieldErrors();
  if (mode === 'login') {
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    tabLogin.setAttribute('aria-selected', 'true');
    tabRegister.setAttribute('aria-selected', 'false');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
  } else {
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    tabRegister.setAttribute('aria-selected', 'true');
    tabLogin.setAttribute('aria-selected', 'false');
    registerForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
  }
};

tabLogin.addEventListener('click', () => switchTab('login'));
tabRegister.addEventListener('click', () => switchTab('register'));

document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-toggle-password');
    const input = document.getElementById(targetId);
    if (!input) return;
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    btn.textContent = isHidden ? 'Hide' : 'Show';
  });
});

regPhone.addEventListener('blur', () => {
  if (regPhone.value.trim()) {
    regPhone.value = formatPhoneIndia(regPhone.value);
  }
});

const fillDemoCredentials = () => {
  switchTab('login');
  loginEmail.value = 'demo@fixtrack.app';
  loginPassword.value = 'Demo@1234';
  showToast('Demo credentials filled');
};

fillDemoBtn.addEventListener('click', fillDemoCredentials);

const params = new URLSearchParams(window.location.search);
if (params.get('demo') === '1') {
  fillDemoCredentials();
} else if (params.get('mode') === 'register') {
  switchTab('register');
}

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearBannerError();
  clearAllFieldErrors();

  const email = loginEmail.value.trim();
  const password = loginPassword.value;
  let valid = true;

  if (!isValidEmail(email)) {
    setFieldError('login-email', 'Enter a valid email address');
    valid = false;
  }
  if (!password) {
    setFieldError('login-password', 'Password is required');
    valid = false;
  }
  if (!valid) return;

  setButtonLoading(loginSubmit, true, 'Signing in...');

  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setStoredToken(data.token);
    localStorage.setItem('fixtrack_shop', JSON.stringify(data.shop));
    window.location.replace('dashboard.html');
  } catch (err) {
    showBannerError(err.message);
  } finally {
    setButtonLoading(loginSubmit, false);
  }
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearBannerError();
  clearAllFieldErrors();

  const shopName = document.getElementById('reg-shop-name').value.trim();
  const ownerName = document.getElementById('reg-owner-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const phone = regPhone.value.trim();
  const category = document.getElementById('reg-category').value;
  const address = document.getElementById('reg-address').value.trim();
  const password = regPassword.value;

  let valid = true;
  if (shopName.length < 2) {
    setFieldError('reg-shop-name', 'Shop name must be at least 2 characters');
    valid = false;
  }
  if (ownerName.length < 2) {
    setFieldError('reg-owner-name', 'Owner name must be at least 2 characters');
    valid = false;
  }
  if (!isValidEmail(email)) {
    setFieldError('reg-email', 'Enter a valid email address');
    valid = false;
  }
  if (phone.replace(/\D/g, '').length < 7) {
    setFieldError('reg-phone', 'Enter a valid phone number');
    valid = false;
  }
  if (address.length < 5) {
    setFieldError('reg-address', 'Enter your shop address');
    valid = false;
  }
  if (password.length < 6) {
    setFieldError('reg-password', 'Password must be at least 6 characters');
    valid = false;
  }
  if (!valid) return;

  setButtonLoading(registerSubmit, true, 'Creating shop...');

  try {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { shopName, ownerName, email, phone, category, address, password },
    });
    setStoredToken(data.token);
    localStorage.setItem('fixtrack_shop', JSON.stringify(data.shop));
    window.location.replace('dashboard.html');
  } catch (err) {
    if (Array.isArray(err.errors) && err.errors.length > 0) {
      const map = {
        shopName: 'reg-shop-name',
        ownerName: 'reg-owner-name',
        email: 'reg-email',
        phone: 'reg-phone',
        address: 'reg-address',
        password: 'reg-password',
      };
      err.errors.forEach((issue) => {
        if (map[issue.field]) setFieldError(map[issue.field], issue.message);
      });
    }
    showBannerError(err.message);
  } finally {
    setButtonLoading(registerSubmit, false);
  }
});
