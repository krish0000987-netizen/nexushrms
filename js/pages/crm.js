// ============================================================
// FILE: js/pages/crm.js
// CRM dashboard — leads, customers, deals
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Sidebar = window.NexusHRMS?.Sidebar;

  let orgId = null, leads = [], customers = [], deals = [];

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }

    renderLayout();
    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
    } catch (e) { console.error(e); }

    await loadCRMData();
    setupEventListeners();
  }

  function renderLayout() {
    const app = document.getElementById('appLayout');
    if (!app) return;
    app.innerHTML = (Sidebar.renderSidebar() || '') +
      '<div class="main-content" id="mainContent">' +
        (Sidebar.renderHeader() || '') +
        '<div class="page-content" id="pageContent"></div>' +
      '</div>';
    setTimeout(() => Sidebar.updateSidebarUser(), 100);
  }

  async function loadCRMData() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';

    try {
      const [leadsData, customersData, dealsData] = await Promise.all([
        API.query('leads', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
        API.query('customers', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
        API.query('deals', { filters: { organization_id: orgId, is_deleted: false }, count: true })
      ]);

      const canCreate = Auth.hasPermission('leads', 'create');

      content.innerHTML = `
        <div class="page-header">
          <div class="page-header-left"><h2>CRM</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>CRM</span></div></div>
          <div class="page-header-right">${canCreate ? '<button class="btn btn-primary" onclick="window.NexusHRMS.CRM.addLead()">+ New Lead</button>' : ''}</div>
        </div>

        <div class="page-title">Customer Relationship Management</div>
        <p class="page-subtitle">Track leads, customers and deals</p>

        <div class="stat-grid">
          <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-info"><div class="stat-label">Leads</div><div class="stat-value">${leadsData?.count || 0}</div></div></div>
          <div class="stat-card"><div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-info"><div class="stat-label">Customers</div><div class="stat-value">${customersData?.count || 0}</div></div></div>
          <div class="stat-card"><div class="stat-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg></div><div class="stat-info"><div class="stat-label">Deals</div><div class="stat-value">${dealsData?.count || 0}</div></div></div>
        </div>

        <div class="card" style="margin-top:24px">
          <div class="card-header"><div class="card-title">Quick Actions</div></div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <a href="/pages/crm/leads.html" class="btn btn-primary">Leads</a>
            <a href="/pages/crm/customers.html" class="btn btn-secondary">Customers</a>
            <a href="/pages/crm/deals.html" class="btn btn-secondary">Deals</a>
            <a href="/pages/crm/cold-calls.html" class="btn btn-secondary">Cold Calls</a>
          </div>
        </div>
      `;
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + error.message + '</p></div>';
    }
  }

  function addLead() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Name</label><input class="form-input" id="leadName" placeholder="Lead name or company"></div>
        <div><label class="form-label">Contact Email</label><input class="form-input" type="email" id="leadEmail" placeholder="contact@example.com"></div>
        <div><label class="form-label">Phone</label><input class="form-input" id="leadPhone" placeholder="+91 98765 43210"></div>
        <div><label class="form-label">Source</label><select class="form-input" id="leadSource"><option value="website">Website</option><option value="referral">Referral</option><option value="cold_call">Cold Call</option><option value="social">Social Media</option><option value="other">Other</option></select></div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="leadNotes" rows="3" placeholder="Additional notes"></textarea></div>
      </div>
    `;

    UI.showModal('Add Lead', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        try {
          await API.insert('leads', {
            organization_id: orgId,
            name: document.getElementById('leadName').value,
            email: document.getElementById('leadEmail').value,
            phone: document.getElementById('leadPhone').value,
            source: document.getElementById('leadSource').value,
            notes: document.getElementById('leadNotes').value,
            status: 'new',
            created_by: Auth.user?.id
          });
          UI.showToast('Success', 'Lead created successfully', 'success');
          close();
          loadCRMData();
        } catch (e) {
          UI.showToast('Error', e.message, 'error');
        }
      }
    });
  }

  function setupEventListeners() {
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    if (sidebarToggle && sidebar) sidebarToggle.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
    document.querySelectorAll('.sidebar-link').forEach(link => link.addEventListener('click', () => document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'))));
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.CRM = { init, addLead };

  document.addEventListener('DOMContentLoaded', init);

})();
