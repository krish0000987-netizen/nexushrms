// ============================================================
// FILE: js/pages/tasks.js
// Tasks — assign, track, update status
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, tasks = [], employees = [];
  let searchQ = '', statusFilter = '';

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
      const [tRes, eRes] = await Promise.all([
        API.query('tasks', {
          filters: { organization_id: orgId, is_deleted: false },
          orderBy: { column: 'created_at', ascending: false },
          limit: 300
        }),
        API.query('employees', {
          filters: { organization_id: orgId, is_active: true, is_deleted: false },
          select: 'id,first_name,last_name',
          limit: 500
        })
      ]);
      tasks = tRes || [];
      employees = eRes || [];
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function empName(id) {
    const e = employees.find(x => x.id === id);
    return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'Unknown';
  }

  function filtered() {
    let list = tasks;
    if (statusFilter) list = list.filter(t => t.status === statusFilter);
    if (searchQ) {
      const q = searchQ.toLowerCase();
      list = list.filter(t => (t.title + ' ' + (t.description || '')).toLowerCase().includes(q));
    }
    return list;
  }

  function render() {
    const content = document.getElementById('pageContent');
    const list = filtered();
    const canAssign = Auth.hasPermission('tasks', 'update') || Auth.hasPermission('tasks', 'manage') || Auth.hasRole('admin') || Auth.hasRole('hr') || Auth.hasRole('manager');

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Tasks</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Tasks</span></div></div>
        <div class="page-header-right">
          ${canAssign ? '<button class="btn btn-primary" onclick="window.NexusHRMS.Tasks.add()">+ New Task</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${tasks.length}</div><div class="stat-label">Total Tasks</div></div>
        <div class="stat-card"><div class="stat-value">${tasks.filter(t => t.status === 'pending' || t.status === 'in_progress').length}</div><div class="stat-label">Open</div></div>
        <div class="stat-card"><div class="stat-value">${tasks.filter(t => t.status === 'completed').length}</div><div class="stat-label">Completed</div></div>
        <div class="stat-card"><div class="stat-value">${tasks.filter(t => t.priority === 'high' || t.priority === 'critical').filter(t => t.status !== 'completed').length}</div><div class="stat-label">High Priority Open</div></div>
      </div>
      <div class="filter-bar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="taskSearch" placeholder="Search tasks..." oninput="window.NexusHRMS.Tasks.search(this.value)">
        </div>
        <select class="filter-select" onchange="window.NexusHRMS.Tasks.filterStatus(this.value)">
          <option value="">All Statuses</option>
          ${['pending', 'in_progress', 'completed', 'on_hold', 'cancelled'].map(s => `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
        </select>
      </div>
    `;

    if (list.length === 0) {
      html += '<div class="empty-state"><h3>No tasks found</h3><p>Create a task to get started.</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="table"><thead><tr><th>Task</th><th>Assignee</th><th>Priority</th><th>Due</th><th>Status</th></tr></thead><tbody>' +
        list.map(t => `
          <tr>
            <td><strong>${UI.escapeHtml(t.title)}</strong>${t.description ? '<div class="muted" style="font-size:0.8rem">' + UI.escapeHtml(t.description) + '</div>' : ''}</td>
            <td>${UI.escapeHtml(empName(t.assigned_to))}</td>
            <td>${UI.statusBadge(t.priority)}</td>
            <td>${UI.formatDate(t.due_date || t.due_at)}</td>
            <td><button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.Tasks.changeStatus('${t.id}')">${UI.statusBadge(t.status)}</button></td>
          </tr>`).join('') + '</tbody></table></div>';
    }

    content.innerHTML = html;
  }

  function search(q) { searchQ = q; render(); }
  function filterStatus(s) { statusFilter = s; render(); }

  function changeStatus(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    const options = ['pending', 'in_progress', 'completed', 'on_hold', 'cancelled']
      .map(s => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('');
    const body = `<div><label class="form-label">Status</label><select class="form-input" id="taskStatus">${options}</select></div>`;
    UI.showModal('Update Task Status', body, {
      confirmText: 'Save',
      onConfirm: async (close) => {
        try {
          const status = document.getElementById('taskStatus').value;
          const updates = { status };
          if (status === 'completed') { updates.completed_at = new Date().toISOString(); updates.progress_percentage = 100; }
          await API.update('tasks', id, updates);
          UI.showToast('Success', 'Task updated', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function add() {
    const empOptions = employees.map(e => `<option value="${e.id}">${UI.escapeHtml(((e.first_name || '') + ' ' + (e.last_name || '')).trim())}</option>`).join('');
    if (!empOptions) { UI.showToast('Info', 'Add employees first', 'info'); return; }
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Task Title *</label><input class="form-input" id="taskTitle" placeholder="Prepare monthly report"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Assignee *</label><select class="form-input" id="taskEmp">${empOptions}</select></div>
          <div><label class="form-label">Due Date</label><input class="form-input" type="date" id="taskDue"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Priority</label><select class="form-input" id="taskPriority">
            <option value="low">Low</option><option value="medium" selected>Medium</option><option value="high">High</option><option value="critical">Critical</option>
          </select></div>
          <div><label class="form-label">Category</label><select class="form-input" id="taskCat">
            <option value="general">General</option><option value="hr">HR</option><option value="recruitment">Recruitment</option>
            <option value="sales">Sales</option><option value="crm">CRM</option><option value="payroll">Payroll</option><option value="field">Field</option><option value="erp">ERP</option>
          </select></div>
        </div>
        <div><label class="form-label">Description</label><textarea class="form-input" id="taskDesc" rows="3"></textarea></div>
      </div>
    `;
    UI.showModal('New Task', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const title = document.getElementById('taskTitle').value.trim();
        if (!title) { UI.showToast('Error', 'Title is required', 'error'); return; }
        try {
          await API.insert('tasks', {
            organization_id: orgId,
            title,
            assigned_to: document.getElementById('taskEmp').value,
            due_date: document.getElementById('taskDue').value || null,
            priority: document.getElementById('taskPriority').value,
            category: document.getElementById('taskCat').value,
            description: document.getElementById('taskDesc').value.trim() || null,
            status: 'pending',
            assigned_by: Auth.user?.id
          });
          UI.showToast('Success', 'Task created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Tasks = { init, load, search, filterStatus, changeStatus, add };

  document.addEventListener('DOMContentLoaded', init);

})();
