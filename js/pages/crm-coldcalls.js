// ============================================================
// FILE: js/pages/crm-coldcalls.js
// Cold Calls — log calls, today/week/month stats, team performance
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, calls = [], leads = [], employees = [];
  let myEmployee = null;

  const OUTCOMES = ['connected', 'not_connected', 'interested', 'follow_up_required', 'converted', 'not_interested'];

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
      const [callRes, leadRes, empRes] = await Promise.all([
        API.query('cold_calls', {
          filters: { organization_id: orgId, is_deleted: false },
          orderBy: { column: 'call_started_at', ascending: false },
          limit: 500
        }),
        API.query('leads', {
          filters: { organization_id: orgId, is_deleted: false },
          select: 'id,first_name,last_name,company_name,phone',
          limit: 500
        }),
        API.query('employees', {
          filters: { organization_id: orgId, is_active: true, is_deleted: false },
          select: 'id,first_name,last_name,user_id',
          limit: 300
        })
      ]);
      calls = callRes || [];
      leads = leadRes || [];
      employees = empRes || [];
      myEmployee = employees.find(e => e.user_id === Auth.user?.id) || null;
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function empName(id) {
    const e = employees.find(x => x.id === id);
    return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'Unknown';
  }

  function leadName(id) {
    const l = leads.find(x => x.id === id);
    if (!l) return 'Walk-in / Other';
    return ((l.first_name || '') + ' ' + (l.last_name || '')).trim() || l.company_name || 'Lead';
  }

  function inRange(call, from, to) {
    const t = new Date(call.call_started_at || call.created_at).getTime();
    return t >= from.getTime() && t <= to.getTime();
  }

  function statsFor(list) {
    return {
      total: list.length,
      connected: list.filter(c => c.outcome === 'connected' || c.outcome === 'interested' || c.outcome === 'converted' || c.outcome === 'follow_up_required').length,
      interested: list.filter(c => c.outcome === 'interested' || c.outcome === 'converted').length,
      followUp: list.filter(c => c.outcome === 'follow_up_required').length,
      converted: list.filter(c => c.outcome === 'converted').length,
      avgDur: list.length ? Math.round(list.reduce((s, c) => s + (c.call_duration_seconds || 0), 0) / list.length) : 0
    };
  }

  function render() {
    const content = document.getElementById('pageContent');
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const today = statsFor(calls.filter(c => inRange(c, startOfDay, now)));
    const week = statsFor(calls.filter(c => inRange(c, startOfWeek, now)));
    const month = statsFor(calls.filter(c => inRange(c, startOfMonth, now)));
    const total = statsFor(calls);
    const canLog = Auth.hasPermission('crm', 'update') || Auth.hasPermission('crm', 'manage') || Auth.hasPermission('sales', 'update');

    // Team performance
    const perEmp = {};
    calls.forEach(c => {
      perEmp[c.employee_id] = perEmp[c.employee_id] || [];
      perEmp[c.employee_id].push(c);
    });

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Cold Calls</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/crm/dashboard.html">CRM</a><span class="breadcrumb-sep">/</span><span>Cold Calls</span></div></div>
        <div class="page-header-right">
          ${canLog ? '<button class="btn btn-primary" onclick="window.NexusHRMS.CRMColdCalls.log()">+ Log Call</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${today.total}</div><div class="stat-label">Today</div></div>
        <div class="stat-card"><div class="stat-value">${week.total}</div><div class="stat-label">This Week</div></div>
        <div class="stat-card"><div class="stat-value">${month.total}</div><div class="stat-label">This Month</div></div>
        <div class="stat-card"><div class="stat-value">${total.total}</div><div class="stat-label">Total Calls</div></div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${month.connected}</div><div class="stat-label">Connected (Month)</div></div>
        <div class="stat-card"><div class="stat-value">${month.interested}</div><div class="stat-label">Interested</div></div>
        <div class="stat-card"><div class="stat-value">${month.followUp}</div><div class="stat-label">Follow-up Needed</div></div>
        <div class="stat-card"><div class="stat-value">${month.total ? Math.round(month.converted / month.total * 100) : 0}%</div><div class="stat-label">Conversion Rate</div></div>
      </div>
      <div class="grid-2" style="margin-top:20px">
        <div class="card">
          <div class="card-header"><h3>Team Performance (This Month)</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Employee</th><th>Calls</th><th>Connected</th><th>Interested</th><th>Converted</th></tr></thead><tbody>
            ${Object.entries(perEmp).map(([empId, list]) => {
              const m = statsFor(list);
              return `<tr><td>${UI.escapeHtml(empName(empId))}</td><td>${m.total}</td><td>${m.connected}</td><td>${m.interested}</td><td>${m.converted}</td></tr>`;
            }).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No calls logged this month</td></tr>'}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Recent Calls</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Lead</th><th>Employee</th><th>Outcome</th><th>When</th></tr></thead><tbody>
            ${calls.slice(0, 15).map(c => `<tr><td>${UI.escapeHtml(leadName(c.lead_id))}</td><td>${UI.escapeHtml(empName(c.employee_id))}</td><td>${UI.statusBadge(c.outcome)}</td><td>${UI.timeAgo(c.call_started_at)}</td></tr>`).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No calls yet</td></tr>'}
          </tbody></table></div>
        </div>
      </div>
    `;

    content.innerHTML = html;
  }

  function log() {
    const leadOptions = leads.map(l => `<option value="${l.id}">${UI.escapeHtml(((l.first_name || '') + ' ' + (l.last_name || '')).trim() || l.company_name || 'Lead')}${l.phone ? ' · ' + UI.escapeHtml(l.phone) : ''}</option>`).join('');
    const formHtml = `
      <div style="display:grid;gap:14px">
        ${leadOptions ? `<div><label class="form-label">Lead</label><select class="form-input" id="ccLead"><option value="">-- New / unsaved lead --</option>${leadOptions}</select></div>` : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Contact Name</label><input class="form-input" id="ccName" placeholder="Contact name"></div>
          <div><label class="form-label">Contact Phone</label><input class="form-input" id="ccPhone" placeholder="+91 98765 43210"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Outcome *</label><select class="form-input" id="ccOutcome">
            ${OUTCOMES.map(o => `<option value="${o}">${o.replace(/_/g, ' ')}</option>`).join('')}
          </select></div>
          <div><label class="form-label">Duration (seconds)</label><input class="form-input" type="number" id="ccDur" value="0"></div>
        </div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="ccNotes" rows="2"></textarea></div>
        <div><label class="form-label">Next Follow-up</label><input class="form-input" type="datetime-local" id="ccFollow"></div>
      </div>
    `;

    UI.showModal('Log Cold Call', formHtml, {
      confirmText: 'Save Call',
      onConfirm: async (close) => {
        if (!myEmployee) { UI.showToast('Error', 'No employee record linked to your account', 'error'); return; }
        const outcome = document.getElementById('ccOutcome').value;
        try {
          let leadId = document.getElementById('ccLead')?.value || null;
          const name = document.getElementById('ccName').value.trim();
          const phone = document.getElementById('ccPhone').value.trim();
          if (!leadId && name) {
            const l = await API.insert('leads', {
              organization_id: orgId,
              first_name: name,
              phone: phone || null,
              lead_source: 'cold_call',
              status: 'new',
              assigned_to: Auth.user?.id
            });
            leadId = l.id;
          }
          await API.insert('cold_calls', {
            organization_id: orgId,
            employee_id: myEmployee.id,
            lead_id: leadId,
            contact_name: name || null,
            contact_phone: phone || null,
            call_duration_seconds: parseInt(document.getElementById('ccDur').value) || 0,
            outcome,
            notes: document.getElementById('ccNotes').value.trim() || null,
            next_follow_up_at: document.getElementById('ccFollow').value ? new Date(document.getElementById('ccFollow').value).toISOString() : null
          });
          UI.showToast('Success', 'Call logged', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.CRMColdCalls = { init, load, log };

  document.addEventListener('DOMContentLoaded', init);

})();
