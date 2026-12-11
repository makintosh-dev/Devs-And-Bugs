import { getErrMsg, projectApi, userApi } from '../api.js';
import { Role } from '../config.js';
import { requireAuth } from '../auth.js';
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
  const user = await requireAuth();
  if (!user) return;

  const isAdmin = user.role === Role.ADMIN;
  const canManageMembers = user.role === Role.ADMIN || user.role === Role.MANAGER;

  let projects = [];
  let directoryUsers = [];
  let editingProject = null;
  let activeProject = null;

  const errorEl = document.getElementById('projects-error');
  const container = document.getElementById('projects-container');

  // Project create/edit modal elements
  const projectModal = document.getElementById('project-modal');
  const projectModalTitle = document.getElementById('project-modal-title');
  const projectForm = document.getElementById('project-form');
  const projectFormErr = document.getElementById('project-form-error');
  const projectNameInput = document.getElementById('project-name-input');
  const projectDescInput = document.getElementById('project-desc-input');
  const projectSaveBtn = document.getElementById('project-save-btn');
  const closeProjectModal = setupModalClose(
    projectModal,
    document.getElementById('project-modal-close'),
    document.getElementById('project-modal-cancel')
  );

  // Members modal elements
  const membersModal = document.getElementById('members-modal');
  const membersTitle = document.getElementById('members-modal-title');
  const membersErr = document.getElementById('members-error');
  const addMemberForm = document.getElementById('add-member-form');
  const addMemberSelect = document.getElementById('add-member-select');
  const addMemberSubmit = document.getElementById('add-member-submit');
  const membersList = document.getElementById('members-list');
  setupModalClose(membersModal, document.getElementById('members-modal-close'), null, () => {
    activeProject = null;
  });

  function openProjectModal(proj = null) {
    editingProject = proj;
    projectModalTitle.textContent = proj ? 'Edit Project' : 'Create Project';
    projectNameInput.value = proj ? proj.name : '';
    projectDescInput.value = proj ? proj.description : '';
    showBoxError(projectFormErr, '');
    projectModal.classList.remove('hidden');
    projectNameInput.focus();
  }

  let primaryBtn = null;
  if (isAdmin) {
    primaryBtn = document.createElement('button');
    primaryBtn.type = 'button';
    primaryBtn.className = 'btn btn-primary btn-sm';
    primaryBtn.innerHTML = `${icons.plus}<span>New Project</span>`;
    primaryBtn.addEventListener('click', () => openProjectModal(null));
  }

  renderAppShell({
    user,
    activeNav: 'projects',
    title: 'Projects',
    primaryAction: primaryBtn,
  });

  function renderMembersModalContent() {
    if (!activeProject) return;
    membersTitle.textContent = `${activeProject.name} — Members`;
    showBoxError(membersErr, '');

    if (canManageMembers) {
      addMemberForm.classList.remove('hidden');
      const existingIds = new Set((activeProject.members || []).map((m) => m.userId));
      const available = directoryUsers.filter((u) => !existingIds.has(u.id));
      addMemberSelect.innerHTML =
        '<option value="">Select a user...</option>' +
        available.map((u) => `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.role)})</option>`).join('');
      addMemberSubmit.disabled = available.length === 0;
    } else {
      addMemberForm.classList.add('hidden');
    }

    const members = activeProject.members || [];
    if (members.length === 0) {
      membersList.innerHTML = '<div class="card-pad muted">No members in this project yet.</div>';
      return;
    }

    membersList.innerHTML = members
      .map(
        (m) => `
        <div class="row-between" style="padding: 12px 16px;">
          <div style="min-width: 0;">
            <div style="font-weight: 600;">${escapeHtml(m.userName)}</div>
            <div class="muted" style="font-size: 12px;">
              ${escapeHtml(m.userEmail)} · ${escapeHtml(roleLabel(m.userRole))}
            </div>
          </div>
          ${
            canManageMembers
              ? `<button type="button" class="btn btn-danger-outline btn-sm" data-remove-user="${m.userId}">Remove</button>`
              : ''
          }
        </div>
      `
      )
      .join('');
  }

  function renderProjects() {
    if (projects.length === 0) {
      container.innerHTML = `
        <div class="card empty-box">
          <img src="./assets/empty-state.svg" alt="" />
          <h3>No projects accessible</h3>
          <p>${isAdmin ? 'Create a project to organize your team and track bugs.' : 'Ask an admin or manager to add you to a project.'}</p>
          ${isAdmin ? '<button type="button" id="empty-create-proj" class="btn btn-primary">Create Project</button>' : ''}
        </div>
      `;
      const btn = document.getElementById('empty-create-proj');
      if (btn) btn.addEventListener('click', () => openProjectModal(null));
      return;
    }

    container.innerHTML = `
      <div class="grid-3">
        ${projects
          .map(
            (proj) => `
            <article class="card project-card">
              <div>
                <div class="row-between" style="align-items: flex-start;">
                  <h2 style="font-size: 16px; font-weight: 700;">${escapeHtml(proj.name)}</h2>
                  <span class="badge ${proj.active ? 'badge-active' : 'badge-inactive'}">
                    ${proj.active ? 'Active' : 'Deactivated'}
                  </span>
                </div>
                <p class="project-desc">${escapeHtml(proj.description)}</p>
                <div class="project-meta">
                  Created by ${escapeHtml(proj.createdByName)} · <span class="mono">${escapeHtml(formatShortDate(proj.createdAt))}</span>
                </div>
              </div>

              <div class="project-footer">
                <div class="row-between muted mono" style="font-size: 12px;">
                  <span>${proj.memberCount} members</span>
                  <span>${proj.openBugCount} open / ${proj.totalBugCount} total bugs</span>
                </div>

                <div class="row-wrap">
                  <a href="./bugs.html?projectId=${proj.id}" class="btn btn-soft btn-sm">View Bugs</a>
                  <button type="button" class="btn btn-secondary btn-sm" data-members-id="${proj.id}">
                    ${canManageMembers ? 'Manage Members' : 'Members'}
                  </button>
                  ${
                    isAdmin
                      ? `
                        <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${proj.id}">Edit</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-toggle-id="${proj.id}">
                          ${proj.active ? 'Deactivate' : 'Activate'}
                        </button>
                      `
                      : ''
                  }
                </div>
              </div>
            </article>
          `
          )
          .join('')}
      </div>
    `;
  }

  async function loadProjects() {
    showBoxError(errorEl, '');
    if (projects.length === 0) {
      container.innerHTML = `
        <div class="grid-3">
          <div class="skeleton" style="height: 190px;"></div>
          <div class="skeleton" style="height: 190px;"></div>
          <div class="skeleton" style="height: 190px;"></div>
        </div>
      `;
    }

    try {
      const list = await projectApi.list();
      projects = list;
      if (canManageMembers) {
        directoryUsers = await userApi.listDirectory();
      }
      renderProjects();
      if (activeProject) {
        activeProject = projects.find((p) => p.id === activeProject.id) || null;
        if (activeProject) renderMembersModalContent();
      }
    } catch (err) {
      showBoxError(errorEl, getErrMsg(err, 'Could not load projects.'));
      container.innerHTML = '';
    }
  }

  container.addEventListener('click', async (e) => {
    const membersBtn = e.target.closest('[data-members-id]');
    if (membersBtn) {
      const id = Number(membersBtn.dataset.membersId);
      activeProject = projects.find((p) => p.id === id) || null;
      if (activeProject) {
        renderMembersModalContent();
        membersModal.classList.remove('hidden');
      }
      return;
    }

    const editBtn = e.target.closest('[data-edit-id]');
    if (editBtn) {
      const id = Number(editBtn.dataset.editId);
      const proj = projects.find((p) => p.id === id);
      if (proj) openProjectModal(proj);
      return;
    }

    const toggleBtn = e.target.closest('[data-toggle-id]');
    if (toggleBtn) {
      const id = Number(toggleBtn.dataset.toggleId);
      const proj = projects.find((p) => p.id === id);
      if (!proj) return;
      showBoxError(errorEl, '');
      try {
        await projectApi.update(proj.id, { active: !proj.active });
        showToast(proj.active ? 'Project deactivated' : 'Project activated');
        await loadProjects();
      } catch (err) {
        showBoxError(errorEl, getErrMsg(err, 'Could not update project status.'));
      }
    }
  });

  projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showBoxError(projectFormErr, '');

    const name = projectNameInput.value.trim();
    const description = projectDescInput.value.trim();

    if (name.length < 2) {
      showBoxError(projectFormErr, 'Project name needs at least 2 characters.');
      return;
    }
    if (!description) {
      showBoxError(projectFormErr, 'Please write a short description.');
      return;
    }

    projectSaveBtn.disabled = true;
    projectSaveBtn.textContent = 'Saving...';
    try {
      if (editingProject) {
        await projectApi.update(editingProject.id, { name, description });
        showToast('Project updated');
      } else {
        await projectApi.create({ name, description });
        showToast('Project created');
      }
      closeProjectModal();
      await loadProjects();
    } catch (err) {
      showBoxError(projectFormErr, getErrMsg(err, 'Could not save project.'));
    } finally {
      projectSaveBtn.disabled = false;
      projectSaveBtn.textContent = 'Save Project';
    }
  });

  addMemberForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    const pickedId = Number(addMemberSelect.value);
    if (!pickedId) return;

    showBoxError(membersErr, '');
    addMemberSubmit.disabled = true;
    try {
      activeProject = await projectApi.addMember(activeProject.id, pickedId);
      showToast('Member added');
      renderMembersModalContent();
      await loadProjects();
    } catch (err) {
      showBoxError(membersErr, getErrMsg(err, 'Failed to add member.'));
    } finally {
      addMemberSubmit.disabled = false;
    }
  });

  membersList.addEventListener('click', async (e) => {
    const removeBtn = e.target.closest('[data-remove-user]');
    if (!removeBtn || !activeProject) return;
    const targetUserId = Number(removeBtn.dataset.removeUser);
    showBoxError(membersErr, '');
    removeBtn.disabled = true;
    try {
      await projectApi.removeMember(activeProject.id, targetUserId);
      showToast('Member removed');
      await loadProjects();
    } catch (err) {
      showBoxError(membersErr, getErrMsg(err, 'Failed to remove member.'));
    } finally {
      removeBtn.disabled = false;
    }
  });

  loadProjects();
}

init();
