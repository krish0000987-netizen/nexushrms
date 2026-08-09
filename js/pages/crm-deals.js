// ============================================================
// FILE: js/pages/crm-deals.js
// Deals — sales pipeline kanban, CRUD, weighted totals
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, deals = [], customers = [], employees = [];
  let searchQ = '', stageFilter = '';

  const STAGES = ['qualification', 'needs_analysis', 'proposal', 'negotiation', 'closed_won', 'closed_lost'];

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
      const [dealRes, custRes, empRes] = await Promise.all([
        API.query('deals', {
          filters: { organization_id: orgId, is_deleted: false },
          orderBy: { column: 'created_at', ascending: false },
          limit: 300
        }),
        API.query('customers', {
          filters: { organization_id: orgId, is_deleted: false },
          select: 'id,company_name',
          limit: 500
        }),
        API.query('employees', {
          filters: { organization_id: orgId, is_active: true, is_deleted: false },
          select: 'id,first_name,last_name,user_id',
          limit: 300
        })
      ]);
      deals = dealRes || [];
      customers = custRes || [];
      employees = empRes || [];
      applyFilters();
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function custName(id) {
    const c = customers.find(x => x.id === id);
    return c ? c.company_name : 'Unknown';
  }

  function ownerName(id) {
    if (!id) return 'Unassigned';
    const e = employees.find(x => x.user_id === id);
    return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'Unassigned';
  }

  function applyFilters() {
    let list = deals;
    if (stageFilter) list = list.filter(d => d.stage === stageFilter);
    if (searchQ) {
      const q = searchQ.toLowerCase();
      list = list.filter(d => ((d.title || '') + ' ' + custName(d.customer_id)).toLowerCase().includes(q));
    }
    window.__filteredDeals = list;
  }

  function filtered() { return window.__filteredDeals || deals; }

  function render() {
    const content = document.getElementById('pageContent');
    const list = filtered();
    const canEdit = Auth.hasPermission('crm', 'update') || Auth.hasPermission('crm', 'manage');
    const openTotal = list.filter(d => d.stage !== 'closed_won' && d.stage !== 'closed_lost').reduce((s, d) => s + (d.value || 0), 0);
    const wonTotal = list.filter(d => d.stage === 'closed_won').reduce((s, d) => s + (d.value || 0), 0);

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Deals</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/crm/dashboard.html">CRM</a><span class="breadcrumb-sep">/</span><span>Deals</span></div></div>
        <div class="page-header-right">
          ${canEdit ? '<button class="btn btn-primary" onclick="window.NexusHRMS.CRMDeals.add()">+ New Deal</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(openTotal)}</div><div class="stat-label">Open Pipeline</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(wonTotal)}</div><div class="stat-label">Won</div></div>
        <div class="stat-card"><div class="stat-value">${list.length}</div><div class="stat-label">Total Deals</div></div>
        <div class="stat-card"><div class="stat-value">${list.filter(d => d.stage === 'closed_lost').length}</div><div class="stat-label">Lost</div></div>
      </div>
      <div class="filter-bar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="dealSearch" placeholder="Search deals..." oninput="window.NexusHRMS.CRMDeals.search(this.value)">
        </div>
        <select class="filter-select" onchange="window.NexusHRMS.CRMDeals.filterStage(this.value)">
          <option value="">All Stages</option>
          ${STAGES.map(s => `<option value="${s}" ${stageFilter === s ? 'selected' : ''}>${label(s)}</option>`).join('')}
        </select>
      </div>
      <div class="kanban" id="kanban"></div>
    `;
    content.innerHTML = html;
    renderKanban();
  }

  function renderKanban() {
    const board = document.getElementById('kanban');
    if (!board) return;
    const list = filtered();
    const byStage = {};
    STAGES.forEach(s => byStage[s] = []);
    list.forEach(d => { byStage[d.stage] = byStage[d.stage] || []; byStage[d.stage].push(d); });

    board.innerHTML = STAGES.map(stage => {
      const items = byStage[stage] || [];
      const total = items.reduce((s, d) => s + (d.value || 0), 0);
      return `
        <div class="kanban-col">
          <h4>${label(stage)} <span class="badge badge-gray">${items.length}</span></h4>
          ${total ? '<p style="font-size:0.8rem;color:var(--primary);font-weight:600;margin:0 0 8px">' + UI.formatCurrency(total) + '</p>' : ''}
          ${items.length === 0 ? '<p style="font-size:0.8rem;color:var(--text-muted);text-align:center;padding:12px 0">Empty</p>' : items.map(d => `
            <div class="kanban-card" onclick="window.NexusHRMS.CRMDeals.view('${d.id}')">
              <h5>${UI.escapeHtml(d.title)}</h5>
              <p>${UI.escapeHtml(custName(d.customer_id))}</p>
              <p style="color:var(--primary)">${UI.formatCurrency(d.value)}</p>
              ${d.probability ? '<div class="progress"><div class="progress-fill" style="width:' + d.probability + '%"></div></div>' : ''}
            </div>`).join('')}
        </div>`;
    }).join('');
  }

  function label(stage) {
    const map = { qualification: 'Qualification', needs_analysis: 'Needs Analysis', proposal: 'Proposal', negotiation: 'Negotiation', closed_won: 'Won', closed_lost: 'Lost' };
    return map[stage] || stage.replace('_', ' ');
  }

  function search(q) { searchQ = q; applyFilters(); renderKanban(); }
  function filterStage(s) { stageFilter = s; applyFilters(); renderKanban(); }

  async function view(id) {
    const d = deals.find(x => x.id === id);
    if (!d) return;
    const canEdit = Auth.hasPermission('crm', 'update') || Auth.hasPermission('crm', 'manage');
    const content = `
      <div style="display:grid;gap:14px">
        <div class="flex-between">
          <div><h3 style="margin:0">${UI.escapeHtml(d.title)}</h3><p style="margin:4px 0 0;color:var(--text-secondary)">${UI.escapeHtml(custName(d.customer_id))}</p></div>
          ${UI.statusBadge(d.stage)}
        </div>
        ${canEdit ? `<div><label class="form-label">Stage</label><select class="form-input" id="dealStage">
          ${STAGES.map(s => `<option value="${s}" ${d.stage === s ? 'selected' : ''}>${label(s)}</option>`).join('')}
        </select></div>` : ''}
        <div class="kv">
          <div class="kv-item"><span class="kv-label">Value</span><span class="kv-value">${UI.formatCurrency(d.value)}</span></div>
          <div class="kv-item"><span class="kv-label">Probability</span><span class="kv-value">${d.probability ?? 0}%</span></div>
          <div class="kv-item"><span class="kv-label">Owner</span><span class="kv-value">${UI.escapeHtml(ownerName(d.assigned_to))}</span></div>
          <div class="kv-item"><span class="kv-label">Close Date</span><span class="kv-value">${UI.formatDate(d.expected_close_date)}</span></div>
        </div>
        ${d.notes ? '<div><span class="form-label">Notes</span><p style="font-size:0.9rem;color:var(--text-secondary)">' + UI.escapeHtml(d.notes) + '</p></div>' : ''}
      </div>
    `;
    const modal = UI.showModal('Deal', content, {
      showCancel: canEdit,
      confirmText: canEdit ? 'Update Stage' : 'Close',
      onConfirm: async (close) => {
        if (!canEdit) { close(); return; }
        try {
          const updates = { stage: document.getElementById('dealStage').value };
          if (updates.stage === 'closed_won') updates.closed_at = new Date().toISOString();
          await API.update('deals', id, updates);
          UI.showToast('Success', 'Deal updated', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function add() {
    const custOptions = customers.map(c => `<option value="${c.id}">${UI.escapeHtml(c.company_name)}</option>`).join('');
    if (!custOptions) {
      UI.showToast('Info', 'Add a customer first', 'info');
      return;
    }
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Title *</label><input class="form-input" id="dealTitle" placeholder="Annual contract renewal"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Customer *</label><select class="form-input" id="dealCust">${custOptions}</select></div>
          <div><label class="form-label">Value (₹)</label><input class="form-input" type="number" id="dealValue" placeholder="500000"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Probability (%)</label><input class="form-input" type="number" id="dealProb" value="20" min="0" max="100"></div>
          <div><label class="form-label">Expected Close</label><input class="form-input" type="date" id="dealClose"></div>
        </div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="dealNotes" rows="2"></textarea></div>
      </div>
    `;

    UI.showModal('New Deal', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const title = document.getElementById('dealTitle').value.trim();
        if (!title) { UI.showToast('Error', 'Title is required', 'error'); return; }
        try {
          await API.insert('deals', {
            organization_id: orgId,
            title,
            customer_id: document.getElementById('dealCust').value,
            value: parseFloat(document.getElementById('dealValue').value) || 0,
            probability: parseInt(document.getElementById('dealProb').value) || 0,
            expected_close_date: document.getElementById('dealClose').value || null,
            notes: document.getElementById('dealNotes').value.trim() || null,
            stage: 'qualification',
            assigned_to: Auth.user?.id
          });
          UI.showToast('Success', 'Deal created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.CRMDeals = { init, load, search, filterStage, view, add };

  document.addEventListener('DOMContentLoaded', init);

})();
