// ============================================================
// FILE: js/pages/pms.js
// Performance Management — Goals, Cycles, Appraisals
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, goals = [], cycles = [], appraisals = [], employees = [];
  let tab = 'goals';

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }
    Layout.renderShell();
    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
    } catch (e) { console.error(e); }
    await load();
    Layout.wireShell();
  }

  async function load() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';
    try {
      const [gRes, cRes, aRes, eRes] = await Promise.all([
        API.query('goals', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'created_at', ascending: false }, limit: 300 }),
        API.query('performance_cycles', { filters: { organization_id: orgId }, orderBy: { column: 'start_date', ascending: false }, limit: 100 }),
        API.query('appraisals', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'created_at', ascending: false }, limit: 300 }),
        API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,first_name,last_name,user_id', limit: 500 })
      ]);
      goals = gRes || [];
      cycles = cRes || [];
      appraisals = aRes || [];
      employees = eRes || [];
      renderShell();
      renderTab();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function empName(id) {
    const e = employees.find(x => x.id === id);
    return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'Unknown';
  }

  function cycleName(id) {
    const c = cycles.find(x => x.id === id);
    return c ? c.name : '--';
  }

  function renderShell() {
    const content = document.getElementById('pageContent');
    content.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>Performance Management</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Performance</span></div></div>
        <div class="page-header-right">
          <button class="btn btn-primary" onclick="window.NexusHRMS.PMS.addForTab()">+ Add</button>
        </div>
      </div>
      <div class="tabs">
        <button class="tab-btn ${tab === 'goals' ? 'active' : ''}" onclick="window.NexusHRMS.PMS.setTab('goals')">Goals</button>
        <button class="tab-btn ${tab === 'cycles' ? 'active' : ''}" onclick="window.NexusHRMS.PMS.setTab('cycles')">Cycles</button>
        <button class="tab-btn ${tab === 'appraisals' ? 'active' : ''}" onclick="window.NexusHRMS.PMS.setTab('appraisals')">Appraisals</button>
      </div>
      <div id="tabContent"></div>
    `;
  }

  function setTab(t) { tab = t; renderShell(); renderTab(); }

  function renderTab() {
    const el = document.getElementById('tabContent');
    if (tab === 'goals') renderGoals(el);
    else if (tab === 'cycles') renderCycles(el);
    else renderAppraisals(el);
  }

  function renderGoals(el) {
    const inProgress = goals.filter(g => g.status === 'in_progress' || g.status === 'not_started').length;
    const completed = goals.filter(g => g.status === 'completed').length;
    let html = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${goals.length}</div><div class="stat-label">Total Goals</div></div>
        <div class="stat-card"><div class="stat-value">${inProgress}</div><div class="stat-label">In Progress</div></div>
        <div class="stat-card"><div class="stat-value">${completed}</div><div class="stat-label">Completed</div></div>
        <div class="stat-card"><div class="stat-value">${Math.round(goals.length ? completed / goals.length * 100 : 0)}%</div><div class="stat-label">Completion</div></div>
      </div>
    `;
    if (goals.length === 0) {
      html += '<div class="empty-state"><h3>No goals yet</h3><p>Create individual or team goals to track performance.</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="table"><thead><tr><th>Goal</th><th>Employee</th><th>Type</th><th>Progress</th><th>Status</th></tr></thead><tbody>' +
        goals.map(g => `
          <tr>
            <td><strong>${UI.escapeHtml(g.title)}</strong>${g.description ? '<div class="muted" style="font-size:0.8rem">' + UI.escapeHtml(g.description) + '</div>' : ''}</td>
            <td>${UI.escapeHtml(empName(g.employee_id))}</td>
            <td>${UI.escapeHtml(g.goal_type)}</td>
            <td style="min-width:140px"><div class="progress"><div class="progress-fill" style="width:${g.progress_percentage || 0}%"></div></div><span class="muted" style="font-size:0.75rem">${g.progress_percentage || 0}%</span></td>
            <td>${UI.statusBadge(g.status)}</td>
          </tr>`).join('') + '</tbody></table></div>';
    }
    el.innerHTML = html;
  }

  function renderCycles(el) {
    let html = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${cycles.filter(c => c.status === 'active').length}</div><div class="stat-label">Active</div></div>
        <div class="stat-card"><div class="stat-value">${cycles.filter(c => c.status === 'upcoming').length}</div><div class="stat-label">Upcoming</div></div>
        <div class="stat-card"><div class="stat-value">${cycles.filter(c => c.status === 'review').length}</div><div class="stat-label">In Review</div></div>
        <div class="stat-card"><div class="stat-value">${cycles.filter(c => c.status === 'completed').length}</div><div class="stat-label">Completed</div></div>
      </div>
    `;
    if (cycles.length === 0) {
      html += '<div class="empty-state"><h3>No performance cycles</h3><p>Define review cycles to run appraisals.</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="table"><thead><tr><th>Cycle</th><th>Period</th><th>Type</th><th>Status</th></tr></thead><tbody>' +
        cycles.map(c => `
          <tr>
            <td><strong>${UI.escapeHtml(c.name)}</strong>${c.appraisal_due_date ? '<div class="muted" style="font-size:0.8rem">Appraisals due ' + UI.formatDate(c.appraisal_due_date) + '</div>' : ''}</td>
            <td>${UI.formatDate(c.start_date)} → ${UI.formatDate(c.end_date)}</td>
            <td>${UI.escapeHtml(c.cycle_type)}</td>
            <td>${UI.statusBadge(c.status)}</td>
          </tr>`).join('') + '</tbody></table></div>';
    }
    el.innerHTML = html;
  }

  function renderAppraisals(el) {
    const avg = appraisals.filter(a => a.overall_rating).length ? (appraisals.filter(a => a.overall_rating).reduce((s, a) => s + Number(a.overall_rating), 0) / appraisals.filter(a => a.overall_rating).length).toFixed(1) : '--';
    let html = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${appraisals.length}</div><div class="stat-label">Total Appraisals</div></div>
        <div class="stat-card"><div class="stat-value">${appraisals.filter(a => a.status === 'draft').length}</div><div class="stat-label">Drafts</div></div>
        <div class="stat-card"><div class="stat-value">${appraisals.filter(a => a.status === 'completed' || a.status === 'acknowledged').length}</div><div class="stat-label">Completed</div></div>
        <div class="stat-card"><div class="stat-value">${avg}</div><div class="stat-label">Avg Rating</div></div>
      </div>
    `;
    if (appraisals.length === 0) {
      html += '<div class="empty-state"><h3>No appraisals yet</h3><p>Create an appraisal linked to a performance cycle.</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="table"><thead><tr><th>Employee</th><th>Cycle</th><th>Type</th><th>Rating</th><th>Status</th></tr></thead><tbody>' +
        appraisals.map(a => `
          <tr>
            <td>${UI.escapeHtml(empName(a.employee_id))}</td>
            <td>${UI.escapeHtml(cycleName(a.performance_cycle_id))}</td>
            <td>${UI.escapeHtml(a.appraisal_type)}</td>
            <td>${a.overall_rating ?? '--'}</td>
            <td>${UI.statusBadge(a.status)}</td>
          </tr>`).join('') + '</tbody></table></div>';
    }
    el.innerHTML = html;
  }

  function addForTab() {
    if (tab === 'goals') addGoal();
    else if (tab === 'cycles') addCycle();
    else addAppraisal();
  }

  function addGoal() {
    const empOptions = employees.map(e => `<option value="${e.id}">${UI.escapeHtml(((e.first_name || '') + ' ' + (e.last_name || '')).trim())}</option>`).join('');
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Goal Title *</label><input class="form-input" id="goalTitle" placeholder="Improve sales conversion"></div>
        ${empOptions ? `<div><label class="form-label">Employee *</label><select class="form-input" id="goalEmp">${empOptions}</select></div>` : '<p class="text-error">No employees found</p>'}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Type</label><select class="form-input" id="goalType"><option value="individual">Individual</option><option value="team">Team</option><option value="department">Department</option></select></div>
          <div><label class="form-label">Priority</label><select class="form-input" id="goalPriority"><option value="low">Low</option><option value="medium" selected>Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Start Date</label><input class="form-input" type="date" id="goalStart"></div>
          <div><label class="form-label">End Date</label><input class="form-input" type="date" id="goalEnd"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Target Value</label><input class="form-input" type="number" id="goalTarget" placeholder="100"></div>
          <div><label class="form-label">Current Value</label><input class="form-input" type="number" id="goalCurrent" placeholder="40"></div>
        </div>
        <div><label class="form-label">Description</label><textarea class="form-input" id="goalDesc" rows="2"></textarea></div>
      </div>
    `;
    UI.showModal('New Goal', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const title = document.getElementById('goalTitle').value.trim();
        if (!title || !empOptions) { UI.showToast('Error', 'Title and employee are required', 'error'); return; }
        try {
          const target = parseFloat(document.getElementById('goalTarget').value);
          const current = parseFloat(document.getElementById('goalCurrent').value) || 0;
          await API.insert('goals', {
            organization_id: orgId,
            employee_id: document.getElementById('goalEmp').value,
            title,
            goal_type: document.getElementById('goalType').value,
            priority: document.getElementById('goalPriority').value,
            start_date: document.getElementById('goalStart').value || null,
            end_date: document.getElementById('goalEnd').value || null,
            target_value: isNaN(target) ? null : target,
            current_value: isNaN(current) ? null : current,
            progress_percentage: target ? Math.min(100, Math.round(current / target * 100)) : 0,
            status: 'not_started',
            description: document.getElementById('goalDesc').value.trim() || null,
            assigned_by: Auth.user?.id
          });
          UI.showToast('Success', 'Goal created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addCycle() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Name *</label><input class="form-input" id="cycName" placeholder="Q3 2026 Performance Review"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Start Date *</label><input class="form-input" type="date" id="cycStart"></div>
          <div><label class="form-label">End Date *</label><input class="form-input" type="date" id="cycEnd"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Type</label><select class="form-input" id="cycType">
            <option value="quarterly">Quarterly</option><option value="monthly">Monthly</option><option value="half_yearly">Half Yearly</option><option value="annual">Annual</option>
          </select></div>
          <div><label class="form-label">Appraisal Due</label><input class="form-input" type="date" id="cycDue"></div>
        </div>
      </div>
    `;
    UI.showModal('New Performance Cycle', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const name = document.getElementById('cycName').value.trim();
        const start = document.getElementById('cycStart').value;
        const end = document.getElementById('cycEnd').value;
        if (!name || !start || !end) { UI.showToast('Error', 'Name, start and end dates are required', 'error'); return; }
        try {
          await API.insert('performance_cycles', {
            organization_id: orgId, name, start_date: start, end_date: end,
            appraisal_due_date: document.getElementById('cycDue').value || null,
            cycle_type: document.getElementById('cycType').value,
            status: 'upcoming'
          });
          UI.showToast('Success', 'Cycle created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addAppraisal() {
    const empOptions = employees.map(e => `<option value="${e.id}">${UI.escapeHtml(((e.first_name || '') + ' ' + (e.last_name || '')).trim())}</option>`).join('');
    const cycOptions = cycles.map(c => `<option value="${c.id}">${UI.escapeHtml(c.name)}</option>`).join('');
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Employee *</label><select class="form-input" id="appEmp">${empOptions}</select></div>
          <div><label class="form-label">Cycle *</label><select class="form-input" id="appCyc">${cycOptions}</select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Type</label><select class="form-input" id="appType">
            <option value="manager">Manager</option><option value="self">Self</option><option value="peer">Peer</option><option value="hr">HR</option><option value="360">360</option>
          </select></div>
          <div><label class="form-label">Overall Rating (1-5)</label><input class="form-input" type="number" step="0.1" min="1" max="5" id="appRating"></div>
        </div>
        <div><label class="form-label">Reviewer Comments</label><textarea class="form-input" id="appComments" rows="3"></textarea></div>
      </div>
    `;
    UI.showModal('New Appraisal', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        if (!empOptions || !cycOptions) { UI.showToast('Error', 'Add employees and a cycle first', 'error'); return; }
        try {
          const rating = parseFloat(document.getElementById('appRating').value);
          await API.insert('appraisals', {
            organization_id: orgId,
            employee_id: document.getElementById('appEmp').value,
            performance_cycle_id: document.getElementById('appCyc').value,
            appraisal_type: document.getElementById('appType').value,
            overall_rating: isNaN(rating) ? null : rating,
            reviewer_comments: document.getElementById('appComments').value.trim() || null,
            status: 'draft'
          });
          UI.showToast('Success', 'Appraisal created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.PMS = { init, load, setTab, addForTab };

  document.addEventListener('DOMContentLoaded', init);

})();
