// ============================================================
// FILE: js/pages/crm-customers.js
// Customers — CRUD, contact persons, search
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, customers = [], contacts = [];
  let searchQ = '', typeFilter = '';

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
      const [custRes, contRes] = await Promise.all([
        API.query('customers', {
          filters: { organization_id: orgId, is_deleted: false },
          orderBy: { column: 'created_at', ascending: false },
          limit: 300
        }),
        API.query('contacts', {
          filters: { organization_id: orgId, is_deleted: false },
          limit: 500
        })
      ]);
      customers = custRes || [];
      contacts = contRes || [];
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function customerContacts(id) {
    return contacts.filter(c => c.customer_id === id);
  }

  function filtered() {
    let list = customers;
    if (typeFilter) list = list.filter(c => c.customer_type === typeFilter);
    if (searchQ) {
      const q = searchQ.toLowerCase();
      list = list.filter(c => {
        const hay = ((c.company_name || '') + ' ' + (c.industry || '') + ' ' + (c.city || '') + ' ' + (c.gstin || '')).toLowerCase();
        return hay.includes(q);
      });
    }
    return list;
  }

  function render() {
    const content = document.getElementById('pageContent');
    const list = filtered();
    const canEdit = Auth.hasPermission('crm', 'update') || Auth.hasPermission('crm', 'manage');

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Customers</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/crm/dashboard.html">CRM</a><span class="breadcrumb-sep">/</span><span>Customers</span></div></div>
        <div class="page-header-right">
          ${canEdit ? '<button class="btn btn-primary" onclick="window.NexusHRMS.CRMCustomers.add()">+ Add Customer</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${list.length}</div><div class="stat-label">Customers</div></div>
        <div class="stat-card"><div class="stat-value">${list.filter(c => c.customer_type === 'business').length}</div><div class="stat-label">Business</div></div>
        <div class="stat-card"><div class="stat-value">${list.filter(c => c.customer_type === 'individual').length}</div><div class="stat-label">Individual</div></div>
        <div class="stat-card"><div class="stat-value">${contacts.length}</div><div class="stat-label">Contacts</div></div>
      </div>
      <div class="filter-bar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="custSearch" placeholder="Search customers..." oninput="window.NexusHRMS.CRMCustomers.search(this.value)">
        </div>
        <select class="filter-select" onchange="window.NexusHRMS.CRMCustomers.filterType(this.value)">
          <option value="">All Types</option>
          <option value="individual" ${typeFilter === 'individual' ? 'selected' : ''}>Individual</option>
          <option value="business" ${typeFilter === 'business' ? 'selected' : ''}>Business</option>
          <option value="government" ${typeFilter === 'government' ? 'selected' : ''}>Government</option>
        </select>
      </div>
    `;

    if (list.length === 0) {
      html += '<div class="empty-state"><h3>No customers found</h3><p>Add your first customer to start building relationships.</p></div>';
    } else {
      html += '<div class="card-list">' + list.map(c => `
        <div class="card-list-item" onclick="window.NexusHRMS.CRMCustomers.view('${c.id}')">
          <div style="flex:1;min-width:0">
            <div class="flex-between">
              <h4 style="margin:0">${UI.escapeHtml(c.company_name)}</h4>
              ${UI.statusBadge(c.status)}
            </div>
            <p class="muted" style="margin:4px 0">${UI.escapeHtml(c.industry || '')}${c.city ? ' · ' + UI.escapeHtml(c.city) : ''}${c.gstin ? ' · GST: ' + UI.escapeHtml(c.gstin) : ''}</p>
            <p style="margin:6px 0 0;font-size:0.85rem">${customerContacts(c.id).length} contacts · ${UI.escapeHtml((c.customer_type || '').replace('_', ' '))}</p>
          </div>
        </div>`).join('') + '</div>';
    }

    content.innerHTML = html;
  }

  function search(q) { searchQ = q; render(); }
  function filterType(t) { typeFilter = t; render(); }

  async function view(id) {
    const c = customers.find(x => x.id === id);
    if (!c) return;
    const canEdit = Auth.hasPermission('crm', 'update') || Auth.hasPermission('crm', 'manage');
    const cts = customerContacts(id);
    const content = `
      <div style="display:grid;gap:14px">
        <div class="flex-between">
          <div>
            <h3 style="margin:0">${UI.escapeHtml(c.company_name)}</h3>
            <p style="margin:4px 0 0;color:var(--text-secondary)">${UI.escapeHtml(c.industry || '')}${c.city ? ' · ' + UI.escapeHtml(c.city) : ''}</p>
          </div>
          ${UI.statusBadge(c.status)}
        </div>
        <div class="kv">
          <div class="kv-item"><span class="kv-label">Type</span><span class="kv-value">${UI.escapeHtml((c.customer_type || '').replace('_', ' '))}</span></div>
          <div class="kv-item"><span class="kv-label">GSTIN</span><span class="kv-value">${UI.escapeHtml(c.gstin || '--')}</span></div>
          <div class="kv-item"><span class="kv-label">Website</span><span class="kv-value">${UI.escapeHtml(c.website || '--')}</span></div>
          <div class="kv-item"><span class="kv-label">Revenue</span><span class="kv-value">${UI.formatCurrency(c.revenue)}</span></div>
        </div>
        <div>
          <span class="form-label">Contacts</span>
          ${cts.length === 0 ? '<p class="muted" style="font-size:0.85rem">No contacts yet</p>' : cts.map(ct => `<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:0.9rem"><strong>${UI.escapeHtml(ct.first_name + ' ' + (ct.last_name || ''))}</strong>${ct.designation ? ' · ' + UI.escapeHtml(ct.designation) : ''}<div class="muted">${UI.escapeHtml(ct.email || '')} ${ct.phone ? '· ' + UI.escapeHtml(ct.phone) : ''}</div></div>`).join('')}
        </div>
      </div>
    `;
    UI.showModal('Customer', content, { confirmText: 'Close' });
  }

  function add() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Company Name *</label><input class="form-input" id="custName" placeholder="Acme Pvt Ltd"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Type</label><select class="form-input" id="custType">
            <option value="business">Business</option><option value="individual">Individual</option><option value="government">Government</option>
          </select></div>
          <div><label class="form-label">Industry</label><input class="form-input" id="custIndustry" placeholder="IT Services"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">City</label><input class="form-input" id="custCity" placeholder="Bengaluru"></div>
          <div><label class="form-label">GSTIN</label><input class="form-input" id="custGst" placeholder="29ABCDE1234F1Z5"></div>
        </div>
        <div><label class="form-label">Website</label><input class="form-input" id="custWeb" placeholder="https://example.com"></div>
        <div class="form-divider">Primary Contact</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Contact Name</label><input class="form-input" id="ctName" placeholder="Rahul Sharma"></div>
          <div><label class="form-label">Contact Phone</label><input class="form-input" id="ctPhone" placeholder="+91 98765 43210"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Contact Email</label><input class="form-input" id="ctEmail" placeholder="rahul@example.com"></div>
          <div><label class="form-label">Designation</label><input class="form-input" id="ctDesig" placeholder="Procurement Head"></div>
        </div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="custNotes" rows="2"></textarea></div>
      </div>
    `;

    UI.showModal('Add Customer', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const name = document.getElementById('custName').value.trim();
        if (!name) { UI.showToast('Error', 'Company name is required', 'error'); return; }
        try {
          const cust = await API.insert('customers', {
            organization_id: orgId,
            company_name: name,
            customer_type: document.getElementById('custType').value,
            industry: document.getElementById('custIndustry').value.trim() || null,
            city: document.getElementById('custCity').value.trim() || null,
            gstin: document.getElementById('custGst').value.trim() || null,
            website: document.getElementById('custWeb').value.trim() || null,
            notes: document.getElementById('custNotes').value.trim() || null,
            status: 'active'
          });
          const ctName = document.getElementById('ctName').value.trim();
          if (ctName) {
            await API.insert('contacts', {
              organization_id: orgId,
              customer_id: cust.id,
              first_name: ctName,
              phone: document.getElementById('ctPhone').value.trim() || null,
              email: document.getElementById('ctEmail').value.trim() || null,
              designation: document.getElementById('ctDesig').value.trim() || null,
              is_primary: true
            });
          }
          UI.showToast('Success', 'Customer added', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.CRMCustomers = { init, load, search, filterType, view, add };

  document.addEventListener('DOMContentLoaded', init);

})();
