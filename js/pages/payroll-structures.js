// ============================================================
// FILE: js/pages/payroll-structures.js
// Salary Structures — components, structures, assignments
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null;
  let components = [], structures = [], structureComponents = [];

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
      const [cRes, sRes, scRes] = await Promise.all([
        API.query('salary_components', { filters: { organization_id: orgId }, orderBy: { column: 'display_order', ascending: true }, limit: 200 }),
        API.query('salary_structures', { filters: { organization_id: orgId }, orderBy: { column: 'effective_from', ascending: false }, limit: 100 }),
        API.query('salary_structure_components', { limit: 500 })
      ]);
      components = cRes || [];
      structures = sRes || [];
      structureComponents = scRes || [];
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function compName(id) {
    const c = components.find(x => x.id === id);
    return c ? c.name : '--';
  }

  function structureValue(sc) {
    if (sc.amount) return '₹' + UI.formatCurrency(sc.amount);
    if (sc.percentage != null) return sc.percentage + '%';
    if (sc.formula) return UI.escapeHtml(sc.formula);
    return '--';
  }

  function render() {
    const content = document.getElementById('pageContent');
    const canEdit = Auth.hasPermission('payroll', 'manage') || Auth.hasRole('admin') || Auth.hasRole('owner');

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Salary Structures</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/payroll/index.html">Payroll</a><span class="breadcrumb-sep">/</span><span>Salary Structures</span></div></div>
        <div class="page-header-right">
          ${canEdit ? '<button class="btn btn-primary" onclick="window.NexusHRMS.PayrollStructures.add()">+ New Structure</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${components.length}</div><div class="stat-label">Components</div></div>
        <div class="stat-card"><div class="stat-value">${components.filter(c => c.component_type === 'earning').length}</div><div class="stat-label">Earnings</div></div>
        <div class="stat-card"><div class="stat-value">${components.filter(c => c.component_type === 'deduction').length}</div><div class="stat-label">Deductions</div></div>
        <div class="stat-card"><div class="stat-value">${structures.length}</div><div class="stat-label">Structures</div></div>
      </div>
      <div class="grid-2" style="margin-top:20px">
        <div class="card">
          <div class="card-header"><h3>Salary Components</h3>${canEdit ? '<button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.PayrollStructures.addComponent()">+ Component</button>' : ''}</div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Component</th><th>Type</th><th>Calc</th><th>Taxable</th></tr></thead><tbody>
            ${components.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No components — see 008_seed.sql for defaults</td></tr>' : components.map(c => `<tr>
              <td><strong>${UI.escapeHtml(c.name)}</strong> <code>${UI.escapeHtml(c.code)}</code></td>
              <td>${UI.escapeHtml(c.component_type.replace('_', ' '))}</td>
              <td>${UI.escapeHtml(c.calculation_type.replace('_', ' '))}</td>
              <td>${c.is_taxable ? '<span class="badge badge-warning">Taxable</span>' : '<span class="badge badge-gray">Non-taxable</span>'}</td>
            </tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Structures</h3></div>
          <div style="display:grid;gap:10px">
            ${structures.length === 0 ? '<p class="muted">No salary structures yet</p>' : structures.map(s => `
              <div class="kanban-card" style="cursor:default">
                <div class="flex-between">
                  <h5 style="margin:0">${UI.escapeHtml(s.name)}</h5>
                  ${s.is_default ? '<span class="badge badge-info">Default</span>' : ''}
                </div>
                <p>Effective ${UI.formatDate(s.effective_from)}${s.effective_to ? ' → ' + UI.formatDate(s.effective_to) : ''}</p>
                <p>${structureComponents.filter(sc => sc.salary_structure_id === s.id).length} components</p>
              </div>`).join('')}
          </div>
        </div>
      </div>
    `;

    content.innerHTML = html;
  }

  function add() {
    const compOptions = components.map(c => `<option value="${c.id}">${UI.escapeHtml(c.name)}</option>`).join('');
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Name *</label><input class="form-input" id="sName" placeholder="Standard Structure"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Effective From *</label><input class="form-input" type="date" id="sFrom"></div>
          <div><label class="form-label">Effective To</label><input class="form-input" type="date" id="sTo"></div>
        </div>
        <div><label class="form-label">Components</label>
          ${compOptions ? `<select class="form-input" id="sComp" multiple size="6">${compOptions}</select>` : '<p class="text-error">Add salary components first</p>'}
        </div>
        <div><label class="form-label">Description</label><textarea class="form-input" id="sDesc" rows="2"></textarea></div>
      </div>
    `;
    UI.showModal('New Salary Structure', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const name = document.getElementById('sName').value.trim();
        const from = document.getElementById('sFrom').value;
        if (!name || !from) { UI.showToast('Error', 'Name and effective date are required', 'error'); return; }
        try {
          const struct = await API.insert('salary_structures', {
            organization_id: orgId, name, effective_from: from,
            effective_to: document.getElementById('sTo').value || null,
            description: document.getElementById('sDesc').value.trim() || null,
            is_active: true
          });
          const sel = Array.from(document.getElementById('sComp').selectedOptions).map(o => o.value);
          for (const cid of sel) {
            await API.insert('salary_structure_components', { salary_structure_id: struct.id, salary_component_id: cid, amount: 0, is_active: true });
          }
          UI.showToast('Success', 'Structure created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addComponent() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Name *</label><input class="form-input" id="cName" placeholder="HRA"></div>
          <div><label class="form-label">Code *</label><input class="form-input" id="cCode" placeholder="HRA"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Type</label><select class="form-input" id="cType">
            <option value="earning">Earning</option><option value="deduction">Deduction</option><option value="employer_contribution">Employer Contribution</option>
          </select></div>
          <div><label class="form-label">Calculation</label><select class="form-input" id="cCalc">
            <option value="fixed">Fixed</option><option value="percentage_of_basic">% of Basic</option><option value="percentage_of_gross">% of Gross</option>
          </select></div>
        </div>
        <div class="flex">
          <label class="perm-item"><input type="checkbox" id="cTaxable" checked> Taxable</label>
          <label class="perm-item"><input type="checkbox" id="cPf"> PF Applicable</label>
          <label class="perm-item"><input type="checkbox" id="cEsi"> ESI Applicable</label>
          <label class="perm-item"><input type="checkbox" id="cPt"> Professional Tax Applicable</label>
        </div>
      </div>
    `;
    UI.showModal('New Salary Component', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const name = document.getElementById('cName').value.trim();
        const code = document.getElementById('cCode').value.trim().toUpperCase();
        if (!name || !code) { UI.showToast('Error', 'Name and code are required', 'error'); return; }
        try {
          await API.insert('salary_components', {
            organization_id: orgId, name, code,
            component_type: document.getElementById('cType').value,
            calculation_type: document.getElementById('cCalc').value,
            is_taxable: document.getElementById('cTaxable').checked,
            is_pf_applicable: document.getElementById('cPf').checked,
            is_esi_applicable: document.getElementById('cEsi').checked,
            is_professional_tax_applicable: document.getElementById('cPt').checked,
            is_active: true
          });
          UI.showToast('Success', 'Component created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.PayrollStructures = { init, load, add, addComponent };

  document.addEventListener('DOMContentLoaded', init);

})();
