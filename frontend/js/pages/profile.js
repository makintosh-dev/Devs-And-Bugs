import { authApi, getErrMsg } from '../api.js';
import { requireAuth } from '../auth.js';
import { renderAppShell } from '../layout.js';
import { escapeHtml, formatShortDate, roleLabel, showBoxError } from '../ui.js';

async function init() {
  let user = await requireAuth();
  if (!user) return;

  renderAppShell({
    user,
    activeNav: 'profile',
    title: 'Profile',
  });

  const infoEl = document.getElementById('profile-info');
  const form = document.getElementById('profile-form');
  const nameInput = document.getElementById('profile-name');
  const currPassInput = document.getElementById('current-password');
  const newPassInput = document.getElementById('new-password');
  const errorEl = document.getElementById('profile-error');
  const msgEl = document.getElementById('profile-msg');
  const saveBtn = document.getElementById('profile-save');

  function renderProfileInfo(u) {
    infoEl.innerHTML = `
      <div>
        <div class="muted" style="font-size: 12px;">Email</div>
        <div style="font-weight: 600; margin-top: 2px;">${escapeHtml(u.email)}</div>
      </div>
      <div>
        <div class="muted" style="font-size: 12px;">Role</div>
        <div style="font-weight: 600; margin-top: 2px;">${escapeHtml(roleLabel(u.role))}</div>
      </div>
      <div>
        <div class="muted" style="font-size: 12px;">Account Status</div>
        <div style="font-weight: 600; color: var(--success); margin-top: 2px;">
          ${u.active ? 'Active' : 'Deactivated'}
        </div>
      </div>
      <div>
        <div class="muted" style="font-size: 12px;">Member Since</div>
        <div class="mono" style="margin-top: 2px;">${escapeHtml(formatShortDate(u.createdAt))}</div>
      </div>
    `;
  }

  renderProfileInfo(user);
  nameInput.value = user.name || '';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showBoxError(errorEl, '');
    msgEl.classList.add('hidden');

    const name = nameInput.value.trim();
    const currentPassword = currPassInput.value;
    const newPassword = newPassInput.value;

    if (name.length < 2) {
      showBoxError(errorEl, 'Display name must be at least 2 characters.');
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Updating...';
    try {
      const updated = await authApi.updateProfile({
        name,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      user = updated;
      renderProfileInfo(updated);
      const sidebarName = document.querySelector('.sidebar-user-name');
      if (sidebarName) sidebarName.textContent = updated.name;
      currPassInput.value = '';
      newPassInput.value = '';
      msgEl.textContent = 'Profile updated.';
      msgEl.classList.remove('hidden');
    } catch (err) {
      showBoxError(errorEl, getErrMsg(err, 'Could not update profile.'));
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Profile';
    }
  });
}

init();
