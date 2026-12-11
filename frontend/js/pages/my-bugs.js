import { bugApi, getErrMsg } from '../api.js';
import { requireAuth } from '../auth.js';
import { BugStatus } from '../config.js';
import { renderAppShell } from '../layout.js';
import {
  escapeHtml,
  formatShortDate,
  priorityLabel,
  severityLabel,
  showBoxError,
  showToast,
  statusBadge,
} from '../ui.js';

const TABS = [
  { label: 'All Assigned', value: 'ALL' },
  { label: 'Assigned', value: BugStatus.ASSIGNED },
  { label: 'In Progress', value: BugStatus.IN_PROGRESS },
  { label: 'Reopened', value: BugStatus.REOPENED },
  { label: 'Fixed', value: BugStatus.FIXED },
  { label: 'Closed', value: BugStatus.CLOSED },
];

async function init() {
  const user = await requireAuth();
  if (!user) return;

  renderAppShell({
    user,
    activeNav: 'my-bugs',
    title: 'My Assigned Bugs',
  });

  let currentFilter = 'ALL';
  const tabsEl = document.getElementById('assigned-tabs');
  const errorEl = document.getElementById('assigned-error');
  const listEl = document.getElementById('assigned-list');

  function renderTabs() {
    tabsEl.innerHTML = TABS.map(
      (tab) => `
        <button
          type="button"
          class="tab-btn ${currentFilter === tab.value ? 'active' : ''}"
          role="tab"
          aria-selected="${currentFilter === tab.value}"
          data-tab="${tab.value}"
        >
          ${escapeHtml(tab.label)}
        </button>
      `
    ).join('');
  }

  function renderBugs(bugs) {
    if (bugs.length === 0) {
      listEl.innerHTML = `
        <div class="empty-box">
          <img src="./assets/empty-state.svg" alt="" />
          <h3>No assigned bugs found</h3>
          <p>When a manager assigns a bug to you, it will appear here.</p>
          <a href="./bugs.html" class="btn btn-primary">Browse Bug Reports</a>
        </div>
      `;
      return;
    }

    listEl.innerHTML = `
      <div class="list-divide">
        ${bugs
          .map(
            (bug) => `
            <div class="list-item">
              <div class="row-between" style="align-items: flex-start;">
                <div class="stack-sm" style="gap: 6px; min-width: 0;">
                  <div class="muted" style="font-size: 12px;">
                    <span class="mono" style="font-weight: 700; color: var(--text-primary);">${escapeHtml(bug.bugKey)}</span>
                    · ${escapeHtml(bug.projectName)}
                    · <span class="mono">Updated ${escapeHtml(formatShortDate(bug.updatedAt))}</span>
                  </div>
                  <a href="./bug-details.html?id=${bug.id}" style="font-size: 16px; font-weight: 700;">
                    ${escapeHtml(bug.title)}
                  </a>
                  <div class="row-wrap">
                    ${statusBadge(bug.status)}
                    ${severityLabel(bug.severity)}
                    ${priorityLabel(bug.priority)}
                  </div>
                </div>

                <div class="row-wrap">
                  ${(bug.allowedNextStatuses || [])
                    .map(
                      (next) => `
                      <button type="button" class="btn btn-primary btn-sm" data-bug-id="${bug.id}" data-next-status="${next}">
                        Mark ${escapeHtml(next.replace('_', ' '))}
                      </button>
                    `
                    )
                    .join('')}
                  <a href="./bug-details.html?id=${bug.id}" class="btn btn-secondary btn-sm">Open Details</a>
                </div>
              </div>
            </div>
          `
          )
          .join('')}
      </div>
    `;
  }

  async function loadAssigned() {
    showBoxError(errorEl, '');
    listEl.innerHTML = '<div class="card-pad muted" style="text-align: center;">Loading your assigned bugs...</div>';
    try {
      const bugs = await bugApi.myAssigned(currentFilter === 'ALL' ? undefined : currentFilter);
      renderBugs(bugs);
    } catch (err) {
      listEl.innerHTML = '';
      showBoxError(errorEl, getErrMsg(err, 'Could not load your assigned bugs.'));
    }
  }

  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    currentFilter = btn.dataset.tab;
    renderTabs();
    loadAssigned();
  });

  listEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-next-status]');
    if (!btn) return;
    const bugId = Number(btn.dataset.bugId);
    const nextStatus = btn.dataset.nextStatus;
    showBoxError(errorEl, '');
    btn.disabled = true;
    try {
      await bugApi.changeStatus(bugId, nextStatus);
      showToast(`Moved to ${nextStatus}`);
      await loadAssigned();
    } catch (err) {
      showBoxError(errorEl, getErrMsg(err, 'Could not update status.'));
      btn.disabled = false;
    }
  });

  renderTabs();
  loadAssigned();
}

init();
