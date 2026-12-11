import { bugApi, getErrMsg, projectApi } from '../api.js';
import { requireAuth } from '../auth.js';
import { BugPriority, BugSeverity, BugStatus, Role } from '../config.js';
import { renderAppShell } from '../layout.js';
import {
  escapeHtml,
  formatDateTime,
  icons,
  priorityLabel,
  severityLabel,
  setupModalClose,
  showBoxError,
  showToast,
  statusBadge,
} from '../ui.js';

async function init() {
  const user = await requireAuth();
  if (!user) return;

  const params = new URLSearchParams(window.location.search);
  const bugId = Number(params.get('id'));
  const isManagerOrAdmin = user.role === Role.ADMIN || user.role === Role.MANAGER;

  let currentBug = null;
  let activeMembers = [];

  const backLink = document.getElementById('back-to-bugs');
  backLink.innerHTML = `${icons.arrowLeft}<span>Back to Bug Reports</span>`;

  const pageErrEl = document.getElementById('bug-page-error');
  const actionErrEl = document.getElementById('bug-action-error');
  const actionMsgEl = document.getElementById('bug-action-msg');
  const contentEl = document.getElementById('bug-details-content');

  // Edit modal
  const editModal = document.getElementById('edit-bug-modal');
  const editTitleEl = document.getElementById('edit-bug-title');
  const editForm = document.getElementById('edit-bug-form');
  const editErrEl = document.getElementById('edit-bug-error');
  const editTitleInput = document.getElementById('edit-bug-title-input');
  const editDescInput = document.getElementById('edit-bug-desc-input');
  const editSeveritySelect = document.getElementById('edit-bug-severity');
  const editPrioritySelect = document.getElementById('edit-bug-priority');
  const editSaveBtn = document.getElementById('edit-bug-save');

  editSeveritySelect.innerHTML = Object.values(BugSeverity)
    .map((s) => `<option value="${s}">${s}</option>`)
    .join('');
  editPrioritySelect.innerHTML = Object.values(BugPriority)
    .map((p) => `<option value="${p}">${p}</option>`)
    .join('');

  const closeEditModal = setupModalClose(
    editModal,
    document.getElementById('edit-bug-close'),
    document.getElementById('edit-bug-cancel')
  );

  const editHeaderBtn = document.createElement('button');
  editHeaderBtn.type = 'button';
  editHeaderBtn.className = 'btn btn-secondary btn-sm hidden';
  editHeaderBtn.innerHTML = `${icons.edit}<span>Edit Bug</span>`;
  editHeaderBtn.addEventListener('click', () => {
    if (!currentBug) return;
    editTitleEl.textContent = `Edit Bug ${currentBug.bugKey}`;
    editTitleInput.value = currentBug.title;
    editDescInput.value = currentBug.description;
    editSeveritySelect.value = currentBug.severity;
    editPrioritySelect.value = currentBug.priority;
    showBoxError(editErrEl, '');
    editModal.classList.remove('hidden');
  });

  renderAppShell({
    user,
    activeNav: 'bugs',
    title: 'Bug Details',
    primaryAction: editHeaderBtn,
  });

  function showActionMsg(message) {
    if (!message) {
      actionMsgEl.classList.add('hidden');
      return;
    }
    actionMsgEl.textContent = message;
    actionMsgEl.classList.remove('hidden');
  }

  function renderDetails(bug, comments, history) {
    const canEdit = isManagerOrAdmin || bug.reportedById === user.id;
    editHeaderBtn.classList.toggle('hidden', !canEdit);

    const commentsHtml =
      comments.length === 0
        ? '<p class="muted" style="margin-bottom: 16px;">No comments yet. Add notes or updates below.</p>'
        : `<div class="list-divide" style="margin-bottom: 16px;">
            ${comments
              .map((c) => {
                const canDelete = c.userId === user.id || user.role === Role.ADMIN;
                return `
                  <div style="padding: 12px 0;">
                    <div class="row-between">
                      <div class="muted" style="font-size: 12px;">
                        <strong style="color: var(--text-primary);">${escapeHtml(c.userName)}</strong>
                        <span> (${escapeHtml(c.userRole)})</span>
                        <span> · </span>
                        <span class="mono">${escapeHtml(formatDateTime(c.createdAt))}</span>
                      </div>
                      ${
                        canDelete
                          ? `<button type="button" class="icon-btn danger" data-delete-comment="${c.id}" aria-label="Delete comment">${icons.trash}</button>`
                          : ''
                      }
                    </div>
                    <p style="margin-top: 6px; white-space: pre-wrap;">${escapeHtml(c.content)}</p>
                  </div>
                `;
              })
              .join('')}
          </div>`;

    const historyHtml =
      history.length === 0
        ? '<p class="muted">No changes logged yet.</p>'
        : `<div class="list-divide">
            ${history
              .map(
                (h) => `
                <div style="padding: 10px 0;">
                  <div class="row-between">
                    <span>
                      <strong>${escapeHtml(h.changedByName)}</strong> updated
                      <span class="code-chip">${escapeHtml(h.fieldName)}</span>
                    </span>
                    <span class="mono muted" style="font-size: 12px;">${escapeHtml(formatDateTime(h.changedAt))}</span>
                  </div>
                  <div class="mono muted" style="font-size: 12px; margin-top: 4px;">
                    ${escapeHtml(h.oldValue ?? 'none')} → <strong style="color: var(--text-primary);">${escapeHtml(h.newValue)}</strong>
                  </div>
                </div>
              `
              )
              .join('')}
          </div>`;

    const nextActionsHtml =
      (bug.allowedNextStatuses || []).length === 0
        ? '<p class="muted" style="font-size: 12.5px;">No status transitions available for your role right now.</p>'
        : `<div class="row-wrap">
            ${bug.allowedNextStatuses
              .map(
                (next) => `
                <button type="button" class="btn btn-primary btn-sm" data-next-status="${next}">
                  Move to ${escapeHtml(next.replace('_', ' '))}
                </button>
              `
              )
              .join('')}
          </div>`;

    const assignCardHtml =
      isManagerOrAdmin && bug.status !== BugStatus.CLOSED
        ? `
          <section class="card card-pad stack-sm">
            <h3 class="card-title">Assign Developer</h3>
            <form id="assign-form" class="stack-sm">
              <div class="form-group">
                <label for="assign-select" class="form-label">Project Member</label>
                <select id="assign-select" class="select">
                  <option value="0">Select assignee...</option>
                  ${activeMembers
                    .map(
                      (m) => `
                      <option value="${m.userId}" ${bug.assignedToId === m.userId ? 'selected' : ''}>
                        ${escapeHtml(m.userName)} (${escapeHtml(m.userRole)})
                      </option>
                    `
                    )
                    .join('')}
                </select>
              </div>
              <button type="submit" id="assign-btn" class="btn btn-primary btn-sm btn-block">
                ${bug.assignedToId ? 'Reassign Bug' : 'Assign Bug'}
              </button>
            </form>
          </section>
        `
        : '';

    contentEl.innerHTML = `
      <div class="details-grid">
        <div class="stack-lg">
          <section class="card card-pad">
            <div class="row-between" style="margin-bottom: 12px;">
              <span class="mono muted" style="font-size: 12.5px;">
                <strong style="color: var(--text-primary);">${escapeHtml(bug.bugKey)}</strong> · ${escapeHtml(bug.projectName)}
              </span>
              ${statusBadge(bug.status)}
            </div>
            <h2 style="font-size: 20px; font-weight: 700;">${escapeHtml(bug.title)}</h2>
            <p style="margin-top: 14px; color: var(--text-secondary); white-space: pre-wrap; line-height: 1.6;">${escapeHtml(bug.description)}</p>
          </section>

          <section class="card card-pad stack-md">
            <h3 class="card-title">Comments (${comments.length})</h3>
            ${commentsHtml}
            <form id="comment-form" class="stack-sm" style="padding-top: 14px; border-top: 1px solid var(--border-color);">
              <label for="new-comment" class="form-label">Add a comment</label>
              <textarea id="new-comment" class="textarea" rows="3" placeholder="Write a comment or status update..."></textarea>
              <div style="display: flex; justify-content: flex-end;">
                <button type="submit" id="post-comment-btn" class="btn btn-primary btn-sm">Post Comment</button>
              </div>
            </form>
          </section>

          <section class="card card-pad stack-md">
            <h3 class="card-title">Audit History (${history.length})</h3>
            ${historyHtml}
          </section>
        </div>

        <aside class="stack-md">
          <section class="card card-pad stack-sm">
            <h3 class="card-title">Bug Metadata</h3>
            <dl style="margin: 0;">
              <div class="dl-row"><dt>Severity</dt><dd>${severityLabel(bug.severity)}</dd></div>
              <div class="dl-row"><dt>Priority</dt><dd>${priorityLabel(bug.priority)}</dd></div>
              <div class="dl-row"><dt>Reporter</dt><dd>${escapeHtml(bug.reportedByName)}</dd></div>
              <div class="dl-row"><dt>Assignee</dt><dd>${escapeHtml(bug.assignedToName ?? 'Unassigned')}</dd></div>
              <div class="dl-row"><dt>Created</dt><dd class="mono" style="font-size: 12px;">${escapeHtml(formatDateTime(bug.createdAt))}</dd></div>
              <div class="dl-row"><dt>Updated</dt><dd class="mono" style="font-size: 12px;">${escapeHtml(formatDateTime(bug.updatedAt))}</dd></div>
            </dl>
          </section>

          <section class="card card-pad stack-sm">
            <h3 class="card-title">Status Actions</h3>
            <p class="muted" style="font-size: 12.5px;">
              Current status: <strong style="color: var(--text-primary);">${escapeHtml(bug.status)}</strong>
            </p>
            ${nextActionsHtml}
          </section>

          ${assignCardHtml}
        </aside>
      </div>
    `;

    wireRenderedHandlers();
  }

  function wireRenderedHandlers() {
    contentEl.querySelectorAll('[data-next-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextStatus = btn.dataset.nextStatus;
        showBoxError(actionErrEl, '');
        showActionMsg('');
        btn.disabled = true;
        try {
          await bugApi.changeStatus(currentBug.id, nextStatus);
          showActionMsg(`Status updated to ${nextStatus}.`);
          await loadDetails();
        } catch (err) {
          showBoxError(actionErrEl, getErrMsg(err, 'Could not change status.'));
          btn.disabled = false;
        }
      });
    });

    const assignForm = document.getElementById('assign-form');
    if (assignForm) {
      const assignSelect = document.getElementById('assign-select');
      const assignBtn = document.getElementById('assign-btn');
      assignBtn.disabled = Number(assignSelect.value) === 0;
      assignSelect.addEventListener('change', () => {
        assignBtn.disabled = Number(assignSelect.value) === 0;
      });

      assignForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const assigneeId = Number(assignSelect.value);
        if (!assigneeId) return;
        showBoxError(actionErrEl, '');
        showActionMsg('');
        assignBtn.disabled = true;
        assignBtn.textContent = 'Assigning...';
        try {
          await bugApi.assign(currentBug.id, assigneeId);
          showActionMsg('Bug assignment updated.');
          await loadDetails();
        } catch (err) {
          showBoxError(actionErrEl, getErrMsg(err, 'Could not assign bug.'));
          assignBtn.disabled = false;
          assignBtn.textContent = currentBug.assignedToId ? 'Reassign Bug' : 'Assign Bug';
        }
      });
    }

    const commentForm = document.getElementById('comment-form');
    const commentInput = document.getElementById('new-comment');
    const postBtn = document.getElementById('post-comment-btn');
    commentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showBoxError(actionErrEl, '');
      const text = commentInput.value.trim();
      if (!text) {
        showBoxError(actionErrEl, 'Write something before posting.');
        return;
      }
      postBtn.disabled = true;
      postBtn.textContent = 'Posting...';
      try {
        await bugApi.addComment(currentBug.id, text);
        showToast('Comment posted');
        await loadDetails();
      } catch (err) {
        showBoxError(actionErrEl, getErrMsg(err, 'Could not post comment.'));
        postBtn.disabled = false;
        postBtn.textContent = 'Post Comment';
      }
    });

    contentEl.querySelectorAll('[data-delete-comment]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const commentId = Number(btn.dataset.deleteComment);
        showBoxError(actionErrEl, '');
        try {
          await bugApi.deleteComment(commentId);
          showToast('Comment deleted');
          await loadDetails();
        } catch (err) {
          showBoxError(actionErrEl, getErrMsg(err, 'Could not delete comment.'));
        }
      });
    });
  }

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentBug) return;
    showBoxError(editErrEl, '');
    const title = editTitleInput.value.trim();
    const description = editDescInput.value.trim();
    if (!title || !description) {
      showBoxError(editErrEl, 'Title and description are required.');
      return;
    }

    editSaveBtn.disabled = true;
    editSaveBtn.textContent = 'Saving...';
    try {
      await bugApi.update(currentBug.id, {
        title,
        description,
        severity: editSeveritySelect.value,
        priority: editPrioritySelect.value,
      });
      closeEditModal();
      showActionMsg('Bug details saved.');
      await loadDetails();
    } catch (err) {
      showBoxError(editErrEl, getErrMsg(err, 'Failed to update bug.'));
    } finally {
      editSaveBtn.disabled = false;
      editSaveBtn.textContent = 'Save Changes';
    }
  });

  async function loadDetails() {
    showBoxError(pageErrEl, '');
    if (!currentBug) {
      contentEl.innerHTML = '<div class="card card-pad muted">Loading bug details...</div>';
    }

    try {
      const [bug, comments, history] = await Promise.all([
        bugApi.get(bugId),
        bugApi.listComments(bugId),
        bugApi.listHistory(bugId),
      ]);
      currentBug = bug;
      const project = await projectApi.get(bug.projectId);
      activeMembers = (project.members || []).filter((m) => m.userActive);
      renderDetails(bug, comments, history);
    } catch (err) {
      contentEl.innerHTML = '';
      showBoxError(pageErrEl, getErrMsg(err, 'Could not load bug details.'));
    }
  }

  if (!Number.isInteger(bugId) || bugId <= 0) {
    showBoxError(pageErrEl, 'Invalid bug ID.');
    return;
  }

  loadDetails();
}

init();
