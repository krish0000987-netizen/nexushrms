// ============================================================
// FILE: js/pages/crm-leads.js
// Leads — pipeline board, CRUD, stage moves, convert to customer
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, leads = [], employees = [];
  let searchQ = '', statusFilter = '', ownerFilter = '';

  const STAGES = ['new', 'contacted', 'qualified', 'meeting_scheduled', 'proposal_sent', 'negotiation', 'won', 'lost'];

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
      const [leadRes, empRes] = await Promise.all([
        API.query('leads', {
          filters: { organization_id: orgId, is_deleted: false },
          orderBy: { column: 'created_at', ascending: false },
          limit: 300
        }),
        API.query('employees', {
          filters: { organization_id: orgId, is_active: true, is_deleted: false },
          select: 'id,first_name,last_name,user_id',
          limit: 300
        })
      ]);
      leads = leadRes || [];
      employees = empRes || [];
      applyFilters();
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function ownerName(id) {
    if (!id) return 'Unassigned';
    const e = employees.find(x => x.user_id === id);
    return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'Unassigned';
  }

  function applyFilters() {
    let list = leads;
    if (statusFilter) list = list.filter(l => l.status === statusFilter);
    if (ownerFilter) list = list.filter(l => l.assigned_to === ownerFilter);
    if (searchQ) {
      const q = searchQ.toLowerCase();
      list = list.filter(l => {
        const hay = ((l.first_name || '') + ' ' + (l.last_name || '') + ' ' + (l.company_name || '') + ' ' + (l.email || '') + ' ' + (l.phone || '')).toLowerCase();
        return hay.includes(q);
      });
    }
    window.__filteredLeads = list;
  }

  function filtered() { return window.__filteredLeads || leads; }

  function render() {
    const content = document.getElementById('pageContent');
    const list = filtered();
    const canEdit = Auth.hasPermission('crm', 'update') || Auth.hasPermission('crm', 'manage');

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Leads</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/crm/dashboard.html">CRM</a><span class="breadcrumb-sep">/</span><span>Leads</span></div></div>
        <div class="page-header-right">
          ${canEdit ? '<button class="btn btn-primary" onclick="window.NexusHRMS.CRMLeads.add()">+ Add Lead</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${list.length}</div><div class="stat-label">Total Leads</div></div>
        <div class="stat-card"><div class="stat-value">${list.filter(l => l.status === 'new' || l.status === 'contacted').length}</div><div class="stat-label">Active</div></div>
        <div class="stat-card"><div class="stat-value">${list.filter(l => l.status === 'won' || l.status === 'converted').length}</div><div class="stat-label">Won / Converted</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(list.reduce((s, l) => s + (l.estimated_value || 0), 0))}</div><div class="stat-label">Pipeline Value</div></div>
      </div>
      <div class="filter-bar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="leadSearch" placeholder="Search leads..." oninput="window.NexusHRMS.CRMLeads.search(this.value)">
        </div>
        <select class="filter-select" onchange="window.NexusHRMS.CRMLeads.filterStatus(this.value)">
          <option value="">All Stages</option>
          ${STAGES.map(s => `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${label(s)}</option>`).join('')}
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
    list.forEach(l => { byStage[l.status] = byStage[l.status] || []; byStage[l.status].push(l); });

    board.innerHTML = STAGES.map(stage => {
      const items = byStage[stage] || [];
      const total = items.reduce((s, i) => s + (i.estimated_value || 0), 0);
      return `
        <div class="kanban-col">
          <h4>${label(stage)} <span class="badge badge-gray">${items.length}</span></h4>
          ${items.length === 0 ? '<p style="font-size:0.8rem;color:var(--text-muted);text-align:center;padding:12px 0">Empty</p>' : items.map(l => {
            const name = ((l.first_name || '') + ' ' + (l.last_name || '')).trim() || l.company_name || 'Lead';
            return `
              <div class="kanban-card" onclick="window.NexusHRMS.CRMLeads.view('${l.id}')">
                <h5>${UI.escapeHtml(name)}</h5>
                ${l.company_name ? '<p>' + UI.escapeHtml(l.company_name) + '</p>' : ''}
                <p>${UI.escapeHtml(l.city || l.phone || '')}</p>
                ${l.estimated_value ? '<p style="color:var(--primary)">' + UI.formatCurrency(l.estimated_value) + '</p>' : ''}
              </div>`;
          }).join('')}
        </div>`;
    }).join('');
  }

  function label(stage) {
    const map = { new: 'New', contacted: 'Contacted', qualified: 'Qualified', meeting_scheduled: 'Meeting', proposal_sent: 'Proposal', negotiation: 'Negotiation', won: 'Won', lost: 'Lost', converted: 'Converted' };
    return map[stage] || stage;
  }

  function search(q) { searchQ = q; applyFilters(); renderKanban(); }
  function filterStatus(s) { statusFilter = s; applyFilters(); renderKanban(); }

  async function view(id) {
    const l = leads.find(x => x.id === id);
    if (!l) return;
    const canEdit = Auth.hasPermission('crm', 'update') || Auth.hasPermission('crm', 'manage');
    const name = ((l.first_name || '') + ' ' + (l.last_name || '')).trim() || l.company_name || 'Lead';
    const content = `
      <div style="display:grid;gap:14px">
        <div class="flex-between">
          <div>
            <h3 style="margin:0">${UI.escapeHtml(name)}</h3>
            <p style="margin:4px 0 0;color:var(--text-secondary)">${UI.escapeHtml(l.email || '')} · ${UI.escapeHtml(l.phone || '')}</p>
          </div>
          ${UI.statusBadge(l.status)}
        </div>
        ${canEdit ? `<div><label class="form-label">Stage</label><select class="form-input" id="leadStage">
          ${STAGES.map(s => `<option value="${s}" ${l.status === s ? 'selected' : ''}>${label(s)}</option>`).join('')}
        </select></div>` : ''}
        <div class="kv">
          <div class="kv-item"><span class="kv-label">Company</span><span class="kv-value">${UI.escapeHtml(l.company_name || '--')}</span></div>
          <div class="kv-item"><span class="kv-label">Source</span><span class="kv-value">${UI.escapeHtml((l.lead_source || '--').replace('_', ' '))}</span></div>
          <div class="kv-item"><span class="kv-label">Owner</span><span class="kv-value">${UI.escapeHtml(ownerName(l.assigned_to))}</span></div>
          <div class="kv-item"><span class="kv-label">Score</span><span class="kv-value">${l.lead_score ?? 0}</span></div>
          <div class="kv-item"><span class="kv-label">Value</span><span class="kv-value">${UI.formatCurrency(l.estimated_value)}</span></div>
          <div class="kv-item"><span class="kv-label">Probability</span><span class="kv-value">${l.probability ?? 0}%</span></div>
        </div>
        ${l.description ? '<div><span class="form-label">Notes</span><p style="font-size:0.9rem;color:var(--text-secondary)">' + UI.escapeHtml(l.description) + '</p></div>' : ''}
        ${l.status === 'won' || l.status === 'converted' ? '<p class="badge badge-success">Converted to customer</p>' : ''}
      </div>
    `;

    const actions = [];
    if (canEdit) {
      actions.push({ label: 'Save Stage', run: async () => {
        try {
          await API.update('leads', id, { status: document.getElementById('leadStage').value });
          UI.showToast('Success', 'Lead updated', 'success');
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }});
      if (l.status === 'won') {
        actions.push({ label: 'Convert to Customer', run: async () => {
          try {
            const cust = await API.insert('customers', {
              organization_id: orgId,
              lead_id: id,
              company_name: l.company_name || ((l.first_name || '') + ' ' + (l.last_name || '')).trim() || 'Converted Lead',
              industry: l.industry || null,
              city: l.city || null,
              phone: l.phone || null,
              email: l.email || null
            });
            await API.update('leads', id, { status: 'converted', converted_to_customer_id: cust.id });
            UI.showToast('Success', 'Lead converted to customer', 'success');
          } catch (e) { UI.showToast('Error', e.message, 'error'); }
        }});
      }
    }
    UI.showModal('Lead', content, {
      showCancel: true,
      confirmText: actions.length ? actions[0].label : 'Close',
      onConfirm: async (close) => { if (actions[0]) await actions[0].run(); close(); load(); }
    });
  }

  function add() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">First Name</label><input class="form-input" id="leadFirst" placeholder="First name"></div>
          <div><label class="form-label">Last Name</label><input class="form-input" id="leadLast" placeholder="Last name"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Company</label><input class="form-input" id="leadCompany" placeholder="Company name"></div>
          <div><label class="form-label">Source</label><select class="form-input" id="leadSource">
            <option value="website">Website</option><option value="referral">Referral</option><option value="cold_call">Cold Call</option>
            <option value="field_visit">Field Visit</option><option value="social_media">Social Media</option><option value="advertisement">Advertisement</option><option value="other">Other</option>
          </select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Email</label><input class="form-input" type="email" id="leadEmail" placeholder="email@example.com"></div>
          <div><label class="form-label">Phone</label><input class="form-input" id="leadPhone" placeholder="+91 98765 43210"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px">
          <div><label class="form-label">City</label><input class="form-input" id="leadCity" placeholder="City"></div>
          <div><label class="form-label">Industry</label><input class="form-input" id="leadIndustry" placeholder="Industry"></div>
          <div><label class="form-label">Value (₹)</label><input class="form-input" type="number" id="leadValue" placeholder="100000"></div>
        </div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="leadNotes" rows="2"></textarea></div>
      </div>
    `;

    UI.showModal('Add Lead', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const first = document.getElementById('leadFirst').value.trim();
        const company = document.getElementById('leadCompany').value.trim();
        if (!first && !company) { UI.showToast('Error', 'Name or company is required', 'error'); return; }
        try {
          await API.insert('leads', {
            organization_id: orgId,
            first_name: first || null,
            last_name: document.getElementById('leadLast').value.trim() || null,
            company_name: company || null,
            email: document.getElementById('leadEmail').value.trim() || null,
            phone: document.getElementById('leadPhone').value.trim() || null,
            city: document.getElementById('leadCity').value.trim() || null,
            industry: document.getElementById('leadIndustry').value.trim() || null,
            lead_source: document.getElementById('leadSource').value,
            estimated_value: parseFloat(document.getElementById('leadValue').value) || null,
            description: document.getElementById('leadNotes').value.trim() || null,
            status: 'new',
            assigned_to: Auth.user?.id
          });
          UI.showToast('Success', 'Lead added', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.CRMLeads = { init, load, search, filterStatus, view, add };

  document.addEventListener('DOMContentLoaded', init);

})();
