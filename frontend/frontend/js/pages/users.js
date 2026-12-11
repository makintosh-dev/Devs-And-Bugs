import { getErrMsg, userApi } from '../api.js';
import { requireAuth } from '../auth.js';
import { Role } from '../config.js';
import { renderAppShell } from '../layout.js';
import {
  escapeHtml,
  formatShortDate,
  icons,
  roleLabel,
  setupModalClose,
  showBoxError,
  showToast,
} from '../ui.js';

async function init() {
  const me = await requireAuth();
  if (!me) return;

  const isAdmin = me.role === Role.ADMIN;
  let users = [];
  let editingUser = null;

  const errorEl = document.getElementById('users-error');
  const container = document.getElementById('users-container');

  const userModal = document.getElementById('user-modal');
  const modalTitle = document.getElementById('user-modal-title');
  const userForm = document.getElementById('user-form');
  const formErr = document.getElementById('user-form-error');
  const nameInput = document.getElementById('user-name-input');
  const emailInput = document.getElementById('user-email-input');
  const roleSelect = document.getElementById('user-role-select');
  const passLabel = document.getElementById('user-password-label');
  const passInput = document.getElementById('user-password-input');
  const saveBtn = document.getElementById('user-save-btn');

  roleSelect.innerHTML = Object.values(Role)
    .map((r) => `<option value="${r}">${r}</option>`)
    .join('');

  const closeModal = setupModalClose(
    userModal,
    document.getElementById('user-modal-close'),
    document.getElementById('user-modal-cancel')
  );

  function openUserModal(target = null) {
    editingUser = target;
    modalTitle.textContent = target ? `Edit ${target.name}` : 'Create User Account';
    nameInput.value = target ? target.name : '';
    emailInput.value = target ? target.email : '';
    roleSelect.value = target ? target.role : Role.MEMBER;
    passInput.value = '';
    passLabel.textContent = target ? 'New Password (optional)' : 'Password';
    passInput.placeholder = target ? 'Leave blank to keep current password' : 'Minimum 6 characters';
    showBoxError(formErr, '');
    userModal.classList.remove('hidden');
    nameInput.focus();
  }

  let primaryBtn = null;
  if (isAdmin) {
    primaryBtn = document.createElement('button');
    primaryBtn.type = 'button';
    primaryBtn.className = 'btn btn-primary btn-sm';
    primaryBtn.innerHTML = `${icons.plus}<span>Create User</span>`;
    primaryBtn.addEventListener('click', () => openUserModal(null));
  }

  renderAppShell({
    user: me,
    activeNav: 'users',
    title: 'User Management',
    primaryAction: primaryBtn,
  });

  if (!isAdmin) {
    container.innerHTML = `
      <div class="empty-box">
        <h3>Access Restricted</h3>
        <p>Only administrators can manage user accounts.</p>
      </div>
    `;
    return;
  }

  function renderTable() {
    container.innerHTML = `
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Created</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${users
              .map(
                (u) => `
                <tr>
                  <td class="mono muted" style="font-size: 12px;">#${u.id}</td>
                  <td style="font-weight: 600;">${escapeHtml(u.name)}</td>
                  <td class="muted">${escapeHtml(u.email)}</td>
                  <td>${escapeHtml(roleLabel(u.role))}</td>
                  <td>
                    <span class="badge ${u.active ? 'badge-active' : 'badge-inactive'}">
                      ${u.active ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td class="mono muted" style="font-size: 12px;">${escapeHtml(formatShortDate(u.createdAt))}</td>
                  <td class="text-right" style="white-space: nowrap;">
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-user="${u.id}">Edit</button>
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      data-toggle-user="${u.id}"
                      ${u.id === me.id ? 'disabled' : ''}
                    >
                      ${u.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function loadUsers() {
    showBoxError(errorEl, '');
    container.innerHTML = '<div class="card-pad muted" style="text-align: center;">Loading users...</div>';
    try {
      users = await userApi.list();
      renderTable();
    } catch (err) {
      container.innerHTML = '';
      showBoxError(errorEl, getErrMsg(err, 'Could not load users.'));
    }
  }

  container.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-user]');
    if (editBtn) {
      const target = users.find((u) => u.id === Number(editBtn.dataset.editUser));
      if (target) openUserModal(target);
      return;
    }

    const toggleBtn = e.target.closest('[data-toggle-user]');
    if (toggleBtn) {
      const target = users.find((u) => u.id === Number(toggleBtn.dataset.toggleUser));
      if (!target) return;
      showBoxError(errorEl, '');
      toggleBtn.disabled = true;
      try {
        await userApi.updateStatus(target.id, !target.active);
        showToast(target.active ? 'User deactivated' : 'User activated');
        await loadUsers();
      } catch (err) {
        showBoxError(errorEl, getErrMsg(err, 'Could not change user status.'));
        toggleBtn.disabled = false;
      }
    }
  });

  userForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showBoxError(formErr, '');

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const role = roleSelect.value;
    const password = passInput.value;

    if (name.length < 2) {
      showBoxError(formErr, 'Name needs at least 2 characters.');
      return;
    }
    if (!email) {
      showBoxError(formErr, 'Email is required.');
      return;
    }
    if (!editingUser && password.length < 6) {
      showBoxError(formErr, 'Password must be at least 6 characters.');
      return;
    }
    if (editingUser && password && password.length < 6) {
      showBoxError(formErr, 'New password must be at least 6 characters.');
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      if (editingUser) {
        await userApi.update(editingUser.id, {
          name,
          email,
          role,
          ...(password ? { password } : {}),
        });
        showToast('User updated');
      } else {
        await userApi.create({ name, email, password, role });
        showToast('User created');
      }
      closeModal();
      await loadUsers();
    } catch (err) {
      showBoxError(formErr, getErrMsg(err, 'Could not save user.'));
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save User';
    }
  });

  loadUsers();
}

init();
