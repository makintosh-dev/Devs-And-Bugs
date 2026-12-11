import { bugApi, getErrMsg, projectApi } from '../api.js';
import { requireAuth } from '../auth.js';
import { BugPriority, BugSeverity, BugStatus } from '../config.js';
import { renderAppShell } from '../layout.js';
import { createPrimaryBugButton, createReportBugModal } from '../report-bug-modal.js';
import {
  escapeHtml,
  formatShortDate,
  icons,
  priorityLabel,
  severityLabel,
  showBoxError,
  statusBadge,
} from '../ui.js';

async function init() {
  const user = await requireAuth();
  if (!user) return;

  const params = new URLSearchParams(window.location.search);
  let projects = [];
  const state = {
    projectId: params.get('projectId') ? Number(params.get('projectId')) : '',
    status: '',
    severity: '',
    priority: '',
    assignedToId: '',
    search: '',
    sortBy: 'updatedAt',
    sortDir: 'desc',
    page: 0,
    size: 8,
  };

  const reportModal = createReportBugModal({
    onCreated: () => {
      state.page = 0;
      loadBugs();
    },
  });

  renderAppShell({
    user,
    activeNav: 'bugs',
    title: 'Bug Reports',
    primaryAction: createPrimaryBugButton(() =>
      reportModal.open(projects, state.projectId ? Number(state.projectId) : null)
    ),
  });

  document.getElementById('search-icon-slot').innerHTML = icons.search;

  const searchInput = document.getElementById('bug-search');
  const projectSelect = document.getElementById('filter-project');
  const statusSelect = document.getElementById('filter-status');
  const severitySelect = document.getElementById('filter-severity');
  const prioritySelect = document.getElementById('filter-priority');
  const assigneeSelect = document.getElementById('filter-assignee');
  const sortBySelect = document.getElementById('sort-by');
  const sortDirBtn = document.getElementById('sort-dir-btn');
  const resetBtn = document.getElementById('reset-filters-btn');
  const countEl = document.getElementById('bugs-count');
  const errorEl = document.getElementById('bugs-error');
  const tableCard = document.getElementById('bugs-table-card');

  statusSelect.innerHTML += Object.values(BugStatus)
    .map((s) => `<option value="${s}">${escapeHtml(s.replace('_', ' '))}</option>`)
    .join('');
  severitySelect.innerHTML += Object.values(BugSeverity)
    .map((s) => `<option value="${s}">${s}</option>`)
    .join('');
  prioritySelect.innerHTML += Object.values(BugPriority)
    .map((p) => `<option value="${p}">${p}</option>`)
    .join('');

  function populateProjectAndAssigneeOptions() {
    projectSelect.innerHTML =
      '<option value="">All Projects</option>' +
      projects.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
    if (state.projectId) {
      projectSelect.value = String(state.projectId);
    }

    const memberMap = new Map();
    for (const p of projects) {
      for (const m of p.members || []) {
        if (!memberMap.has(m.userId)) {
          memberMap.set(m.userId, m.userName);
        }
      }
    }
    const members = Array.from(memberMap.entries()).sort((a, b) => a[1].localeCompare(b[1]));
    assigneeSelect.innerHTML =
      '<option value="">All Assignees</option>' +
      members.map(([id, name]) => `<option value="${id}">${escapeHtml(name)}</option>`).join('');
  }

  function renderBugTable(pageData) {
    countEl.textContent = `${pageData.totalElements} matching bugs`;

    if (pageData.content.length === 0) {
      tableCard.innerHTML = `
        <div class="empty-box">
          <img src="./assets/empty-state.svg" alt="" />
          <h3>No matching bug reports</h3>
          <p>Try clearing filters or report a new bug.</p>
          <button type="button" id="empty-report-bug" class="btn btn-primary">Report Bug</button>
        </div>
      `;
      document.getElementById('empty-report-bug').addEventListener('click', () =>
        reportModal.open(projects, state.projectId ? Number(state.projectId) : null)
      );
      return;
    }

    const rows = pageData.content
      .map(
        (bug) => `
        <tr>
          <td class="mono" style="font-size: 12.5px; font-weight: 600; white-space: nowrap;">
            <a href="./bug-details.html?id=${bug.id}" class="text-link">${escapeHtml(bug.bugKey)}</a>
          </td>
          <td style="max-width: 380px;">
            <a href="./bug-details.html?id=${bug.id}" style="font-weight: 600; display: block;">
              ${escapeHtml(bug.title)}
            </a>
            <span class="muted" style="font-size: 12px;">
              ${escapeHtml(bug.projectName)} · Reported by ${escapeHtml(bug.reportedByName)}
            </span>
          </td>
          <td>${statusBadge(bug.status)}</td>
          <td>${severityLabel(bug.severity)}</td>
          <td>${priorityLabel(bug.priority)}</td>
          <td style="font-size: 12.5px; white-space: nowrap;">
            ${bug.assignedToName ? escapeHtml(bug.assignedToName) : '<span class="muted" style="font-style: italic;">Unassigned</span>'}
          </td>
          <td class="text-right mono muted" style="font-size: 12px; white-space: nowrap;">
            ${escapeHtml(formatShortDate(bug.updatedAt))}
          </td>
        </tr>
      `
      )
      .join('');

    tableCard.innerHTML = `
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Title &amp; Project</th>
              <th>Status</th>
              <th>Severity</th>
              <th>Priority</th>
              <th>Assignee</th>
              <th class="text-right">Updated</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="pagination">
        <span class="mono">Page ${pageData.page + 1} of ${pageData.totalPages}</span>
        <div class="row-wrap">
          <button type="button" id="prev-page-btn" class="btn btn-secondary btn-sm" ${pageData.page === 0 ? 'disabled' : ''}>
            ${icons.chevronLeft}<span>Previous</span>
          </button>
          <button type="button" id="next-page-btn" class="btn btn-secondary btn-sm" ${pageData.page + 1 >= pageData.totalPages ? 'disabled' : ''}>
            <span>Next</span>${icons.chevronRight}
          </button>
        </div>
      </div>
    `;

    document.getElementById('prev-page-btn').addEventListener('click', () => {
      state.page = Math.max(0, state.page - 1);
      loadBugs();
    });
    document.getElementById('next-page-btn').addEventListener('click', () => {
      state.page += 1;
      loadBugs();
    });
  }

  async function loadBugs() {
    showBoxError(errorEl, '');
    tableCard.innerHTML = '<div class="card-pad muted" style="text-align: center;">Loading bug reports...</div>';

    try {
      const data = await bugApi.list({
        projectId: state.projectId || undefined,
        status: state.status || undefined,
        severity: state.severity || undefined,
        priority: state.priority || undefined,
        assignedToId: state.assignedToId || undefined,
        search: state.search.trim() || undefined,
        sortBy: state.sortBy,
        sortDir: state.sortDir,
        page: state.page,
        size: state.size,
      });
      renderBugTable(data);
    } catch (err) {
      tableCard.innerHTML = '';
      showBoxError(errorEl, getErrMsg(err, 'Could not load bug reports.'));
    }
  }

  let searchTimer = null;
  searchInput.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      state.search = searchInput.value;
      state.page = 0;
      loadBugs();
    }, 180);
  });

  projectSelect.addEventListener('change', () => {
    state.projectId = projectSelect.value ? Number(projectSelect.value) : '';
    state.page = 0;
    const url = new URL(window.location.href);
    if (state.projectId) {
      url.searchParams.set('projectId', String(state.projectId));
    } else {
      url.searchParams.delete('projectId');
    }
    window.history.replaceState({}, '', url);
    loadBugs();
  });

  statusSelect.addEventListener('change', () => {
    state.status = statusSelect.value;
    state.page = 0;
    loadBugs();
  });

  severitySelect.addEventListener('change', () => {
    state.severity = severitySelect.value;
    state.page = 0;
    loadBugs();
  });

  prioritySelect.addEventListener('change', () => {
    state.priority = prioritySelect.value;
    state.page = 0;
    loadBugs();
  });

  assigneeSelect.addEventListener('change', () => {
    state.assignedToId = assigneeSelect.value ? Number(assigneeSelect.value) : '';
    state.page = 0;
    loadBugs();
  });

  sortBySelect.addEventListener('change', () => {
    state.sortBy = sortBySelect.value;
    loadBugs();
  });

  sortDirBtn.addEventListener('click', () => {
    state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
    sortDirBtn.textContent = state.sortDir === 'desc' ? 'Descending' : 'Ascending';
    loadBugs();
  });

  resetBtn.addEventListener('click', () => {
    state.projectId = '';
    state.status = '';
    state.severity = '';
    state.priority = '';
    state.assignedToId = '';
    state.search = '';
    state.sortBy = 'updatedAt';
    state.sortDir = 'desc';
    state.page = 0;

    searchInput.value = '';
    projectSelect.value = '';
    statusSelect.value = '';
    severitySelect.value = '';
    prioritySelect.value = '';
    assigneeSelect.value = '';
    sortBySelect.value = 'updatedAt';
    sortDirBtn.textContent = 'Descending';

    const url = new URL(window.location.href);
    url.searchParams.delete('projectId');
    window.history.replaceState({}, '', url);
    loadBugs();
  });

  try {
    projects = await projectApi.list();
    populateProjectAndAssigneeOptions();
  } catch {
    // filter options remain defaults if project list fails
  }
  loadBugs();
}

init();
