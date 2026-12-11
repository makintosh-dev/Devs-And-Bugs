import { bugApi, getErrMsg } from './api.js';
import { BugPriority, BugSeverity } from './config.js';
import { escapeHtml, icons, setupModalClose, showBoxError, showToast } from './ui.js';

export function createReportBugModal({ onCreated }) {
  const modal = document.createElement('div');
  modal.id = 'report-bug-modal';
  modal.className = 'modal-overlay hidden';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'report-bug-title');

  modal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 id="report-bug-title">Report New Bug</h2>
        <button type="button" class="icon-btn" id="rb-close-btn" aria-label="Close Report Bug dialog"></button>
      </div>
      <form id="rb-form" class="modal-body stack-md" novalidate>
        <div id="rb-error" class="alert alert-error hidden" role="alert"></div>

        <div class="form-group">
          <label for="rb-project" class="form-label">Project</label>
          <select id="rb-project" class="select"></select>
        </div>

        <div class="form-group">
          <label for="rb-title" class="form-label">Title</label>
          <input id="rb-title" type="text" class="input" placeholder="Short summary of the defect" required />
        </div>

        <div class="form-group">
          <label for="rb-desc" class="form-label">Description &amp; Reproduction Steps</label>
          <textarea id="rb-desc" class="textarea" rows="4" placeholder="Expected vs actual behavior and steps to reproduce" required></textarea>
        </div>

        <div class="grid-2">
          <div class="form-group">
            <label for="rb-severity" class="form-label">Severity</label>
            <select id="rb-severity" class="select">
              ${Object.values(BugSeverity).map((s) => `<option value="${s}">${s}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <div class="row-between">
              <label for="rb-priority" class="form-label">Priority</label>
              <button type="button" id="rb-suggest-btn" class="text-link" style="background: none; border: none; padding: 0; font-size: 12px;">
                Suggest Priority
              </button>
            </div>
            <select id="rb-priority" class="select">
              ${Object.values(BugPriority).map((p) => `<option value="${p}">${p}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-group">
          <label for="rb-strategy" class="form-label">Recommendation Strategy</label>
          <select id="rb-strategy" class="select">
            <option value="KEYWORD_URGENCY">Keyword Urgency Strategy</option>
            <option value="SEVERITY_BASELINE">Severity Baseline Strategy</option>
          </select>
        </div>

        <div id="rb-tip" class="alert alert-info hidden" style="font-size: 12.5px;"></div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="rb-cancel-btn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="rb-submit-btn">Submit Bug Report</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  const form = modal.querySelector('#rb-form');
  const errBox = modal.querySelector('#rb-error');
  const projectSelect = modal.querySelector('#rb-project');
  const titleInput = modal.querySelector('#rb-title');
  const descInput = modal.querySelector('#rb-desc');
  const severitySelect = modal.querySelector('#rb-severity');
  const prioritySelect = modal.querySelector('#rb-priority');
  const strategySelect = modal.querySelector('#rb-strategy');
  const suggestBtn = modal.querySelector('#rb-suggest-btn');
  const tipBox = modal.querySelector('#rb-tip');
  const submitBtn = modal.querySelector('#rb-submit-btn');

  const close = setupModalClose(
    modal,
    modal.querySelector('#rb-close-btn'),
    modal.querySelector('#rb-cancel-btn')
  );

  let activeProjects = [];

  suggestBtn.addEventListener('click', async () => {
    showBoxError(errBox, '');
    suggestBtn.disabled = true;
    suggestBtn.textContent = 'Checking...';
    try {
      const rec = await bugApi.recommendPriority({
        severity: severitySelect.value,
        title: titleInput.value,
        description: descInput.value,
        strategy: strategySelect.value,
      });
      prioritySelect.value = rec.recommendedPriority;
      tipBox.textContent = `${rec.strategyUsed}: ${rec.rationale}`;
      tipBox.classList.remove('hidden');
    } catch (err) {
      showBoxError(errBox, getErrMsg(err, 'Could not recommend priority.'));
    } finally {
      suggestBtn.disabled = false;
      suggestBtn.textContent = 'Suggest Priority';
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showBoxError(errBox, '');

    const title = titleInput.value.trim();
    const description = descInput.value.trim();
    const projectId = Number(projectSelect.value);

    if (!title) {
      showBoxError(errBox, 'Please enter a bug title.');
      return;
    }
    if (!description) {
      showBoxError(errBox, 'Please add a description.');
      return;
    }
    if (!projectId) {
      showBoxError(errBox, 'Pick an active project first.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    try {
      const created = await bugApi.create({
        title,
        description,
        projectId,
        severity: severitySelect.value,
        priority: prioritySelect.value,
      });
      close();
      showToast(`Reported ${created.bugKey}`);
      if (onCreated) onCreated(created);
    } catch (err) {
      showBoxError(errBox, getErrMsg(err, 'Failed to submit bug report.'));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Bug Report';
    }
  });

  return {
    open(projects = [], defaultProjectId = null) {
      activeProjects = projects.filter((p) => p.active);
      if (activeProjects.length === 0) {
        projectSelect.innerHTML = '<option value="0">No active projects available</option>';
        submitBtn.disabled = true;
      } else {
        projectSelect.innerHTML = activeProjects
          .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
          .join('');
        const target = defaultProjectId && activeProjects.some((p) => p.id === Number(defaultProjectId))
          ? String(defaultProjectId)
          : String(activeProjects[0].id);
        projectSelect.value = target;
        submitBtn.disabled = false;
      }

      titleInput.value = '';
      descInput.value = '';
      severitySelect.value = BugSeverity.MEDIUM;
      prioritySelect.value = BugPriority.MEDIUM;
      strategySelect.value = 'KEYWORD_URGENCY';
      tipBox.classList.add('hidden');
      showBoxError(errBox, '');
      modal.classList.remove('hidden');
      titleInput.focus();
    },
  };
}

export function createPrimaryBugButton(onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-primary btn-sm';
  btn.innerHTML = `${icons.plus}<span>Report Bug</span>`;
  btn.addEventListener('click', onClick);
  return btn;
}
