import { dashboardApi, getErrMsg, projectApi } from '../api.js';
import { requireAuth } from '../auth.js';
import { BugPriority, BugStatus, Role } from '../config.js';
import { renderAppShell } from '../layout.js';
import { createPrimaryBugButton, createReportBugModal } from '../report-bug-modal.js';
import {
  escapeHtml,
  formatShortDate,
  priorityLabel,
  severityLabel,
  statusBadge,
} from '../ui.js';

const STATUS_BAR_CLASS = {
  [BugStatus.OPEN]: 'bar-open',
  [BugStatus.ASSIGNED]: 'bar-assigned',
  [BugStatus.IN_PROGRESS]: 'bar-in-progress',
  [BugStatus.FIXED]: 'bar-fixed',
  [BugStatus.CLOSED]: 'bar-closed',
  [BugStatus.REOPENED]: 'bar-reopened',
};

const PRIORITY_BAR_CLASS = {
  [BugPriority.URGENT]: 'bar-urgent',
  [BugPriority.HIGH]: 'bar-high',
  [BugPriority.MEDIUM]: 'bar-medium',
  [BugPriority.LOW]: 'bar-low',
};

function renderSkeletons(container) {
  container.innerHTML = `
    <div class="grid-4">
      <div class="skeleton" style="height: 100px;"></div>
      <div class="skeleton" style="height: 100px;"></div>
      <div class="skeleton" style="height: 100px;"></div>
      <div class="skeleton" style="height: 100px;"></div>
    </div>
    <div class="grid-2">
      <div class="skeleton" style="height: 240px;"></div>
      <div class="skeleton" style="height: 240px;"></div>
    </div>
  `;
}

function renderSummary(container, summary) {
  const statusBars = summary.statusBreakdown
    .map((item) => {
      const pct = summary.totalBugs > 0 ? Math.round((item.count / summary.totalBugs) * 100) : 0;
      return `
        <div class="bar-row">
          <div class="bar-meta">
            <span>${escapeHtml(item.status.replace('_', ' '))}</span>
            <span class="mono muted">${item.count} (${pct}%)</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill ${STATUS_BAR_CLASS[item.status] || 'bar-closed'}" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    })
    .join('');

  const priorityBars = summary.priorityBreakdown
    .map((item) => {
      const pct = summary.totalBugs > 0 ? Math.round((item.count / summary.totalBugs) * 100) : 0;
      return `
        <div class="bar-row">
          <div class="bar-meta">
            <span>${escapeHtml(item.priority)}</span>
            <span class="mono muted">${item.count} (${pct}%)</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill ${PRIORITY_BAR_CLASS[item.priority] || 'bar-medium'}" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    })
    .join('');

  const projectRows =
    summary.projectStats.length === 0
      ? '<div class="card-pad muted">No projects assigned yet.</div>'
      : `
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Project</th>
                <th class="text-right">Total</th>
                <th class="text-right">Open / Reopened</th>
                <th class="text-right">In Progress</th>
                <th class="text-right">Fixed</th>
                <th class="text-right">Closed</th>
                <th class="text-right">Critical / High</th>
              </tr>
            </thead>
            <tbody>
              ${summary.projectStats
                .map(
                  (ps) => `
                  <tr>
                    <td>
                      <a href="./bugs.html?projectId=${ps.projectId}" style="font-weight: 600;">
                        ${escapeHtml(ps.projectName)}
                      </a>
                      ${!ps.active ? '<span class="muted" style="font-size: 12px; margin-left: 6px;">(Inactive)</span>' : ''}
                    </td>
                    <td class="text-right mono">${ps.totalBugs}</td>
                    <td class="text-right mono">${ps.openBugs}</td>
                    <td class="text-right mono">${ps.inProgressBugs}</td>
                    <td class="text-right mono">${ps.fixedBugs}</td>
                    <td class="text-right mono">${ps.closedBugs}</td>
                    <td class="text-right mono" style="color: var(--danger); font-weight: 600;">${ps.criticalOrHighBugs}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

  const assignedMarkup =
    summary.assignedBugs.length === 0
      ? '<div class="card-pad muted">Nothing active is assigned to you right now.</div>'
      : `<div class="list-divide">
          ${summary.assignedBugs
            .map(
              (bug) => `
              <a href="./bug-details.html?id=${bug.id}" class="list-item">
                <div class="row-between">
                  <span class="mono muted" style="font-size: 12px;">${escapeHtml(bug.bugKey)} · ${escapeHtml(bug.projectName)}</span>
                  ${statusBadge(bug.status)}
                </div>
                <div style="font-weight: 600; margin-top: 4px;">${escapeHtml(bug.title)}</div>
                <div class="row-wrap muted" style="margin-top: 6px; font-size: 12px;">
                  <span>Severity: ${severityLabel(bug.severity)}</span>
                  <span>·</span>
                  <span>Priority: ${priorityLabel(bug.priority)}</span>
                </div>
              </a>
            `
            )
            .join('')}
        </div>`;

  const recentMarkup =
    summary.recentActivity.length === 0
      ? '<div class="card-pad muted">No recent changes yet.</div>'
      : `<div class="list-divide">
          ${summary.recentActivity
            .map(
              (act) => `
              <a href="./bug-details.html?id=${act.bugId}" class="list-item">
                <div class="row-between muted" style="font-size: 12px;">
                  <span class="mono">${escapeHtml(act.bugKey)}</span>
                  <span class="mono">${escapeHtml(formatShortDate(act.changedAt))}</span>
                </div>
                <div style="font-weight: 500; margin-top: 3px;">${escapeHtml(act.bugTitle)}</div>
                <div class="muted" style="font-size: 12.5px; margin-top: 4px;">
                  ${escapeHtml(act.changedByName)} updated <span class="code-chip">${escapeHtml(act.fieldName)}</span>:
                  <span class="mono">${escapeHtml(act.oldValue ?? 'none')}</span> →
                  <strong class="mono">${escapeHtml(act.newValue)}</strong>
                </div>
              </a>
            `
            )
            .join('')}
        </div>`;

  container.innerHTML = `
    <section class="grid-4" aria-label="Key metrics">
      <article class="card kpi-card">
        <span class="kpi-label">Accessible Projects</span>
        <div class="kpi-value-row">
          <span class="kpi-value mono">${summary.totalProjects}</span>
          <span class="kpi-sub mono">${summary.activeProjects} active</span>
        </div>
      </article>
      <article class="card kpi-card">
        <span class="kpi-label">Total Bugs Tracked</span>
        <div class="kpi-value-row">
          <span class="kpi-value mono">${summary.totalBugs}</span>
          <span class="kpi-sub mono">${summary.unassignedBugsCount} unassigned</span>
        </div>
      </article>
      <article class="card kpi-card">
        <span class="kpi-label">Open Critical / High</span>
        <div class="kpi-value-row">
          <span class="kpi-value danger mono">${summary.criticalAndHighBugs}</span>
          <span class="kpi-sub">active defects</span>
        </div>
      </article>
      <article class="card kpi-card">
        <span class="kpi-label">Assigned to Me</span>
        <div class="kpi-value-row">
          <span class="kpi-value mono">${summary.assignedToMeCount}</span>
          <a href="./my-bugs.html" class="text-link" style="font-size: 12px;">View queue</a>
        </div>
      </article>
    </section>

    <section class="grid-2">
      <article class="card card-pad stack-md">
        <h2 class="card-title">Status Breakdown</h2>
        <div class="stack-sm">${statusBars}</div>
      </article>
      <article class="card card-pad stack-md">
        <h2 class="card-title">Priority Breakdown</h2>
        <div class="stack-sm">${priorityBars}</div>
      </article>
    </section>

    <section class="card">
      <div class="card-header">
        <h2 class="card-title">Project Summary</h2>
        <a href="./projects.html" class="text-link" style="font-size: 12.5px;">All projects</a>
      </div>
      ${projectRows}
    </section>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <h2 class="card-title">My Assigned Active Bugs</h2>
          <a href="./my-bugs.html" class="text-link" style="font-size: 12.5px;">Open queue</a>
        </div>
        ${assignedMarkup}
      </article>

      <article class="card">
        <div class="card-header">
          <h2 class="card-title">Recent Changes</h2>
          <a href="./bugs.html" class="text-link" style="font-size: 12.5px;">All bugs</a>
        </div>
        ${recentMarkup}
      </article>
    </section>
  `;
}

async function init() {
  const user = await requireAuth();
  if (!user) return;

  let projects = [];
  const reportModal = createReportBugModal({
    onCreated: () => loadData(),
  });

  renderAppShell({
    user,
    activeNav: 'dashboard',
    title: 'Dashboard',
    primaryAction: createPrimaryBugButton(() => reportModal.open(projects)),
  });

  const subtitleEl = document.getElementById('dashboard-subtitle');
  if (user.role === Role.ADMIN) {
    subtitleEl.textContent = 'Overview across all projects and team activity';
  } else if (user.role === Role.MANAGER) {
    subtitleEl.textContent = 'Overview for the projects you manage';
  } else {
    subtitleEl.textContent = 'Your accessible projects and assigned bugs';
  }

  const errorEl = document.getElementById('dashboard-error');
  const contentEl = document.getElementById('dashboard-content');

  async function loadData() {
    errorEl.classList.add('hidden');
    renderSkeletons(contentEl);

    try {
      const [summary, projectList] = await Promise.all([
        dashboardApi.summary(),
        projectApi.list(),
      ]);
      projects = projectList;
      renderSummary(contentEl, summary);
    } catch (err) {
      contentEl.innerHTML = '';
      errorEl.innerHTML = `
        <span>${escapeHtml(getErrMsg(err, 'Could not load dashboard stats.'))}</span>
        <button type="button" id="dashboard-retry" class="btn btn-secondary btn-sm">Retry</button>
      `;
      errorEl.classList.remove('hidden');
      document.getElementById('dashboard-retry').addEventListener('click', loadData);
    }
  }

  loadData();
}

init();
