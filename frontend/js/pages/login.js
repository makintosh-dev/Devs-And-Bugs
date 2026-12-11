import { getErrMsg } from '../api.js';
import { loginWithPassword, redirectIfAuthenticated } from '../auth.js';
import { getTheme, toggleTheme } from '../theme.js';
import { escapeHtml, showBoxError } from '../ui.js';

const DEMO_USERS = [
  { role: 'Admin', name: 'Elena Vance', email: 'admin@devsandbugs.local', pass: 'Admin@123' },
  { role: 'Manager', name: 'Marcus Chen', email: 'marcus.manager@devsandbugs.local', pass: 'Manager@123' },
  { role: 'Member', name: 'Liam Carter', email: 'liam.dev@devsandbugs.local', pass: 'Member@123' },
];

async function init() {
  const redirected = await redirectIfAuthenticated();
  if (redirected) return;

  const themeBtn = document.getElementById('theme-toggle-btn');
  const syncThemeLabel = (theme) => {
    themeBtn.textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
  };
  syncThemeLabel(getTheme());
  themeBtn.addEventListener('click', () => syncThemeLabel(toggleTheme()));

  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const errorBox = document.getElementById('login-error');
  const submitBtn = document.getElementById('login-submit');
  const form = document.getElementById('login-form');
  const demoContainer = document.getElementById('demo-accounts');

  demoContainer.innerHTML = DEMO_USERS.map(
    (u, index) => `
      <button type="button" class="demo-card" data-demo-index="${index}">
        <div class="demo-card-role">${escapeHtml(u.role)}</div>
        <div class="demo-card-name">${escapeHtml(u.name)}</div>
      </button>
    `
  ).join('');

  demoContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-demo-index]');
    if (!btn) return;
    const item = DEMO_USERS[Number(btn.dataset.demoIndex)];
    if (!item) return;
    emailInput.value = item.email;
    passwordInput.value = item.pass;
    showBoxError(errorBox, '');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showBoxError(errorBox, '');

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showBoxError(errorBox, 'Enter your email and password first.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';
    try {
      await loginWithPassword(email, password);
      window.location.replace('./index.html');
    } catch (err) {
      showBoxError(errorBox, getErrMsg(err, 'Invalid email or password.'));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });
}

init();
