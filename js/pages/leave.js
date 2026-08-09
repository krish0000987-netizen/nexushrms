// ============================================================
// FILE: js/pages/leave.js
// Leave management — balance, apply, approve
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, myEmployeeId = null;
  let leaveBalance = [], leaveTypes = [], myApplications = [], pendingApplications = [];

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }

    Layout.renderShell();
    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
      myEmployeeId = await getMyEmployeeId();
      leaveTypes = await API.query('leave_types', { filters: { organization_id: orgId, is_active: true }, orderBy: { column: 'name', ascending: true } }) || [];
    } catch (e) { console.error(e); }

    await loadLeaveData();
    Layout.wireShell();
  }

  async function loadLeaveData() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';

    try {
      const isApprover = Auth.roles.some(r => ['owner','admin','hr','hr_manager','manager'].includes(r.slug));
      const typeMap = {};
      leaveTypes.forEach(t => { typeMap[t.id] = t; });

      if (myEmployeeId) {
        leaveBalance = await API.query('leave_allocations', {
          select: '*, leave_types(name)',
          filters: { employee_id: myEmployeeId }
        }) || [];
        myApplications = await API.query('leave_applications', {
          select: '*, leave_types(name)',
          filters: { employee_id: myEmployeeId, is_deleted: false },
          orderBy: { column: 'created_at', ascending: false },
          limit: 30
        }) || [];
      }
      if (isApprover) {
        pendingApplications = await API.query('leave_applications', {
          select: '*, leave_types(name), employees(first_name, last_name, employee_id)',
          filters: { organization_id: orgId, status: 'pending', is_deleted: false },
          orderBy: { column: 'created_at', ascending: false }
        }) || [];
      }
      renderLeavePage();
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + error.message + '</p></div>';
    }
  }

  function renderLeavePage() {
    const content = document.getElementById('pageContent');
    const canApplyLeave = myEmployeeId && (Auth.hasPermission('leave', 'apply') || Auth.hasPermission('leave', 'create'));
    const isApprover = Auth.roles.some(r => ['owner','admin','hr','hr_manager','manager'].includes(r.slug));

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Leave Management</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Leave</span></div></div>
        <div class="page-header-right">
          ${canApplyLeave ? '<button class="btn btn-primary" onclick="window.NexusHRMS.Leave.apply()">+ Apply Leave</button>' : ''}
        </div>
      </div>
    `;

    // Leave balance cards
    if (myEmployeeId && leaveBalance.length > 0) {
      html += '<p class="page-subtitle">Your leave balance</p><div class="stat-grid">';
      leaveBalance.forEach(lb => {
        const available = Math.max(0, (lb.allocated_days || 0) - (lb.used_days || 0) - (lb.pending_days || 0));
        const pct = lb.allocated_days > 0 ? (((lb.allocated_days - available) / lb.allocated_days) * 100) : 0;
        html += `
          <div class="stat-card">
            <div class="stat-info">
              <div class="stat-label">${UI.escapeHtml(lb.leave_types?.name || 'Leave Type')}</div>
              <div class="stat-value">${available} days</div>
              <div class="progress" style="margin-top:8px"><div class="progress-bar" style="width:${pct}%"></div></div>
              <div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px">${lb.used_days || 0} used / ${lb.allocated_days || 0} allocated</div>
            </div>
          </div>
        `;
      });
      html += '</div>';
    }

    // My applications
    if (myEmployeeId && myApplications.length > 0) {
      html += `
        <div class="card" style="margin-top:24px">
          <div class="card-header"><div class="card-title">My Leave Requests</div><div class="card-subtitle">${myApplications.length} recent</div></div>
          <div class="table-container">
            <table class="data-table">
              <thead><tr><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Status</th></tr></thead>
              <tbody>
                ${myApplications.map(a => `
                  <tr>
                    <td>${UI.escapeHtml(a.leave_types?.name || 'Leave')}</td>
                    <td>${UI.formatDate(a.from_date)}</td>
                    <td>${UI.formatDate(a.to_date)}</td>
                    <td>${a.total_days ?? '--'}</td>
                    <td>${UI.escapeHtml(a.reason || '--')}</td>
                    <td>${UI.statusBadge(a.status)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    // Pending approvals for approvers
    if (isApprover) {
      if (pendingApplications.length > 0) {
        html += `
          <div class="card" style="margin-top:24px">
            <div class="card-header"><div class="card-title">Pending Approvals</div><div class="card-subtitle">${pendingApplications.length} awaiting</div></div>
            <div class="table-container">
              <table class="data-table">
                <thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Applied On</th><th>Actions</th></tr></thead>
                <tbody>
                  ${pendingApplications.map(a => {
                    const e = a.employees || {};
                    const name = ((e.first_name || '') + ' ' + (e.last_name || '')).trim() || (e.employee_id || '--');
                    return `
                    <tr>
                      <td>${UI.escapeHtml(name)}</td>
                      <td>${UI.escapeHtml(a.leave_types?.name || 'Leave')}</td>
                      <td>${UI.formatDate(a.from_date)}</td>
                      <td>${UI.formatDate(a.to_date)}</td>
                      <td>${a.total_days ?? '--'}</td>
                      <td>${UI.formatDate(a.created_at)}</td>
                      <td>
                        <button class="btn btn-sm btn-success" onclick="window.NexusHRMS.Leave.approve('${a.id}')">Approve</button>
                        <button class="btn btn-sm btn-danger" onclick="window.NexusHRMS.Leave.reject('${a.id}')">Reject</button>
                      </td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else {
        html += '<div class="empty-state" style="margin-top:24px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><h3>No pending leave requests</h3><p>All leave requests have been processed.</p></div>';
      }
    }

    content.innerHTML = html;
  }

  function apply() {
    if (!myEmployeeId) { UI.showToast('Error', 'Employee record not found', 'error'); return; }

    const typeOptions = leaveTypes.map(t => `<option value="${t.id}">${UI.escapeHtml(t.name)} (${t.code || ''})</option>`).join('');

    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Leave Type</label><select class="form-input" id="leaveType"><option value="">Select leave type</option>${typeOptions}</select></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">From Date</label><input class="form-input" type="date" id="leaveFrom"></div>
          <div><label class="form-label">To Date</label><input class="form-input" type="date" id="leaveTo"></div>
        </div>
        <div><label class="form-label">Reason</label><textarea class="form-input" id="leaveReason" rows="3" placeholder="Reason for leave"></textarea></div>
      </div>
    `;

    UI.showModal('Apply Leave', formHtml, {
      confirmText: 'Submit',
      onConfirm: async (close) => {
        const fromDate = document.getElementById('leaveFrom').value;
        const toDate = document.getElementById('leaveTo').value;
        const typeId = document.getElementById('leaveType').value;
        if (!typeId) { UI.showToast('Error', 'Please select a leave type', 'error'); return; }
        if (!fromDate || !toDate) { UI.showToast('Error', 'Please select dates', 'error'); return; }
        if (new Date(toDate) < new Date(fromDate)) { UI.showToast('Error', 'To date must be after from date', 'error'); return; }
        const totalDays = Math.round(((new Date(toDate) - new Date(fromDate)) / 86400000) + 1);

        try {
          const inserted = await API.insert('leave_applications', {
            employee_id: myEmployeeId,
            organization_id: orgId,
            leave_type_id: typeId,
            from_date: fromDate,
            to_date: toDate,
            total_days: totalDays,
            reason: document.getElementById('leaveReason').value.trim(),
            status: 'pending'
          });

          // Reserve pending days on the allocation (best effort)
          try {
            const alloc = await API.query('leave_allocations', { filters: { employee_id: myEmployeeId, leave_type_id: typeId }, limit: 1 });
            if (alloc?.[0]) {
              await API.update('leave_allocations', alloc[0].id, { pending_days: (alloc[0].pending_days || 0) + totalDays });
            }
          } catch (e2) { /* allocation may not exist */ }

          UI.showToast('Success', 'Leave application submitted', 'success');
          close();
          loadLeaveData();
        } catch (error) {
          UI.showToast('Error', error.message, 'error');
        }
      }
    });
  }

  async function approve(id) {
    try {
      await API.update('leave_applications', id, { status: 'approved', reviewed_by: Auth.user?.id, reviewed_at: new Date().toISOString() });
      // Move pending → used on allocation (best effort)
      const app = pendingApplications.find(a => a.id === id);
      if (app) {
        try {
          const alloc = await API.query('leave_allocations', { filters: { employee_id: app.employee_id, leave_type_id: app.leave_type_id }, limit: 1 });
          if (alloc?.[0]) {
            await API.update('leave_allocations', alloc[0].id, {
              used_days: (alloc[0].used_days || 0) + app.total_days,
              pending_days: Math.max(0, (alloc[0].pending_days || 0) - app.total_days)
            });
          }
        } catch (e2) {}
      }
      UI.showToast('Success', 'Leave approved', 'success');
      loadLeaveData();
    } catch (e) { UI.showToast('Error', e.message, 'error'); }
  }

  async function reject(id) {
    try {
      await API.update('leave_applications', id, { status: 'rejected', reviewed_by: Auth.user?.id, reviewed_at: new Date().toISOString() });
      const app = pendingApplications.find(a => a.id === id);
      if (app) {
        try {
          const alloc = await API.query('leave_allocations', { filters: { employee_id: app.employee_id, leave_type_id: app.leave_type_id }, limit: 1 });
          if (alloc?.[0]) {
            await API.update('leave_allocations', alloc[0].id, { pending_days: Math.max(0, (alloc[0].pending_days || 0) - app.total_days) });
          }
        } catch (e2) {}
      }
      UI.showToast('Success', 'Leave rejected', 'success');
      loadLeaveData();
    } catch (e) { UI.showToast('Error', e.message, 'error'); }
  }

  async function getMyEmployeeId() {
    if (!Auth.user) return null;
    const result = await API.query('employees', { filters: { user_id: Auth.user.id }, limit: 1 });
    return result?.[0]?.id || null;
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Leave = { init, apply, approve, reject };

  document.addEventListener('DOMContentLoaded', init);

})();
