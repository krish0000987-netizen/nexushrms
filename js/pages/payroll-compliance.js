// ============================================================
// FILE: js/pages/payroll-compliance.js
// Indian payroll compliance configuration — configurable,
// never hard-coded. Tax regimes, PF, ESI, Professional Tax.
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null;
  let taxRules = [], pfRules = [], esiRules = [], ptRules = [];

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
      const [tRes, pRes, eRes, ptRes] = await Promise.all([
        API.query('tax_rules', { filters: { organization_id: orgId }, orderBy: { column: 'effective_from', ascending: false }, limit: 50 }),
        API.query('pf_rules', { filters: { organization_id: orgId }, orderBy: { column: 'effective_from', ascending: false }, limit: 50 }),
        API.query('esi_rules', { filters: { organization_id: orgId }, orderBy: { column: 'effective_from', ascending: false }, limit: 50 }),
        API.query('professional_tax_rules', { filters: { organization_id: orgId }, orderBy: { column: 'effective_from', ascending: false }, limit: 50 })
      ]);
      taxRules = tRes || [];
      pfRules = pRes || [];
      esiRules = eRes || [];
      ptRules = ptRes || [];
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function slabSummary(slabs) {
    if (!Array.isArray(slabs) || slabs.length === 0) return 'No slabs configured';
    return slabs.map(s => `≤${s.up_to ?? '∞'}: ${s.rate}%${s.cess ? ' + ' + s.cess + '% cess' : ''}`).join(', ');
  }

  function render() {
    const content = document.getElementById('pageContent');
    const canEdit = Auth.hasPermission('payroll', 'manage') || Auth.hasRole('admin') || Auth.hasRole('owner');

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Payroll Compliance</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/payroll/index.html">Payroll</a><span class="breadcrumb-sep">/</span><span>Compliance</span></div></div>
      </div>
      <div class="info-banner warning" style="margin-bottom:20px">
        <span>⚠️</span>
        <div><strong>Configurable compliance settings.</strong> Indian payroll statutory rules (PF, ESI, Professional Tax, income-tax slabs) change over time. The rates below are configuration — verify every value against current Indian law and rules before using payroll in production. Consult a qualified professional for compliance sign-off.</div>
      </div>

      <div class="card" style="margin-bottom:20px">
        <div class="card-header"><h3>Income Tax Regimes (Slabs)</h3>${canEdit ? '<button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.PayrollCompliance.addTax()">+ Regime</button>' : ''}</div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Regime</th><th>Effective</th><th>Slabs</th><th>Status</th></tr></thead><tbody>
          ${taxRules.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No tax regimes configured — see 008_seed.sql for defaults</td></tr>' : taxRules.map(r => `<tr>
            <td><strong>${UI.escapeHtml(r.regime_name)}</strong></td>
            <td>${UI.formatDate(r.effective_from)}${r.effective_to ? ' → ' + UI.formatDate(r.effective_to) : ''}</td>
            <td style="font-size:0.8rem">${UI.escapeHtml(slabSummary(r.slabs))}</td>
            <td>${r.is_active ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-gray">Inactive</span>'}</td>
          </tr>`).join('')}
        </tbody></table></div>
      </div>

      <div class="grid-2">
        <div class="card" style="margin-bottom:20px">
          <div class="card-header"><h3>PF / EPF Rules</h3>${canEdit ? '<button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.PayrollCompliance.addPf()">+ PF Rule</button>' : ''}</div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Effective</th><th>Wage Ceiling</th><th>EE Rate</th><th>ER Rate</th></tr></thead><tbody>
            ${pfRules.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No PF rules</td></tr>' : pfRules.map(r => `<tr>
              <td>${UI.formatDate(r.effective_from)}</td>
              <td>₹${UI.formatCurrency(r.wage_ceiling)}</td>
              <td>${r.employee_rate}%</td>
              <td>${r.employer_rate}%</td>
            </tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card" style="margin-bottom:20px">
          <div class="card-header"><h3>ESI Rules</h3>${canEdit ? '<button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.PayrollCompliance.addEsi()">+ ESI Rule</button>' : ''}</div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Effective</th><th>Wage Ceiling</th><th>EE Rate</th><th>ER Rate</th></tr></thead><tbody>
            ${esiRules.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No ESI rules</td></tr>' : esiRules.map(r => `<tr>
              <td>${UI.formatDate(r.effective_from)}</td>
              <td>₹${UI.formatCurrency(r.wage_ceiling)}</td>
              <td>${r.employee_rate}%</td>
              <td>${r.employer_rate}%</td>
            </tr>`).join('')}
          </tbody></table></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Professional Tax Rules (by state)</h3>${canEdit ? '<button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.PayrollCompliance.addPt()">+ State Rule</button>' : ''}</div>
        <div class="table-wrap"><table class="table"><thead><tr><th>State</th><th>Effective</th><th>Slabs</th><th>Status</th></tr></thead><tbody>
          ${ptRules.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No professional tax rules</td></tr>' : ptRules.map(r => `<tr>
            <td><strong>${UI.escapeHtml(r.state_code)}</strong></td>
            <td>${UI.formatDate(r.effective_from)}${r.effective_to ? ' → ' + UI.formatDate(r.effective_to) : ''}</td>
            <td style="font-size:0.8rem">${UI.escapeHtml(slabSummary(r.slabs))}</td>
            <td>${r.is_active ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-gray">Inactive</span>'}</td>
          </tr>`).join('')}
        </tbody></table></div>
      </div>
    `;

    content.innerHTML = html;
  }

  function addTax() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Regime Name *</label><input class="form-input" id="tName" placeholder="New Regime FY 2026-27"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Effective From *</label><input class="form-input" type="date" id="tFrom"></div>
          <div><label class="form-label">Effective To</label><input class="form-input" type="date" id="tTo"></div>
        </div>
        <div><label class="form-label">Slabs (JSON) *</label><textarea class="form-input" id="tSlabs" rows="4">[{"up_to": 300000, "rate": 0}, {"up_to": 700000, "rate": 5}, {"up_to": 1000000, "rate": 10}, {"up_to": 1200000, "rate": 15}, {"up_to": 1500000, "rate": 20}, {"rate": 30}]</textarea>
        <p class="muted" style="margin-top:4px">Format: [{"up_to": 300000, "rate": 5, "cess": 4}] — up_to may be omitted on the final slab. Verify against current law.</p></div>
      </div>
    `;
    UI.showModal('New Tax Regime', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const name = document.getElementById('tName').value.trim();
        const from = document.getElementById('tFrom').value;
        let slabs;
        try { slabs = JSON.parse(document.getElementById('tSlabs').value); }
        catch (e) { UI.showToast('Error', 'Invalid slabs JSON', 'error'); return; }
        if (!name || !from || !Array.isArray(slabs)) { UI.showToast('Error', 'Name, date and slabs are required', 'error'); return; }
        try {
          await API.insert('tax_rules', {
            organization_id: orgId, regime_name: name, effective_from: from,
            effective_to: document.getElementById('tTo').value || null,
            slabs, is_active: true
          });
          UI.showToast('Success', 'Tax regime added', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addPf() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Effective From *</label><input class="form-input" type="date" id="pFrom"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Wage Ceiling (₹)</label><input class="form-input" type="number" id="pCeil" value="15000"></div>
          <div><label class="form-label">Employee Rate %</label><input class="form-input" type="number" step="0.01" id="pEe" value="12"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Employer Rate %</label><input class="form-input" type="number" step="0.01" id="pEr" value="12"></div>
          <div><label class="form-label">EPS % (of ER share)</label><input class="form-input" type="number" step="0.01" id="pEps" value="8.33"></div>
        </div>
      </div>
    `;
    UI.showModal('New PF Rule', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const from = document.getElementById('pFrom').value;
        if (!from) { UI.showToast('Error', 'Effective date is required', 'error'); return; }
        try {
          await API.insert('pf_rules', {
            organization_id: orgId, effective_from: from,
            wage_ceiling: parseFloat(document.getElementById('pCeil').value) || 15000,
            employee_rate: parseFloat(document.getElementById('pEe').value) || 12,
            employer_rate: parseFloat(document.getElementById('pEr').value) || 12,
            employee_eps_rate: parseFloat(document.getElementById('pEps').value) || 8.33,
            is_active: true
          });
          UI.showToast('Success', 'PF rule added', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addEsi() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Effective From *</label><input class="form-input" type="date" id="eFrom"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Wage Ceiling (₹)</label><input class="form-input" type="number" id="eCeil" value="25000"></div>
          <div><label class="form-label">Employee Rate %</label><input class="form-input" type="number" step="0.01" id="eEe" value="0.75"></div>
        </div>
        <div><label class="form-label">Employer Rate %</label><input class="form-input" type="number" step="0.01" id="eEr" value="3.25"></div>
      </div>
    `;
    UI.showModal('New ESI Rule', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const from = document.getElementById('eFrom').value;
        if (!from) { UI.showToast('Error', 'Effective date is required', 'error'); return; }
        try {
          await API.insert('esi_rules', {
            organization_id: orgId, effective_from: from,
            wage_ceiling: parseFloat(document.getElementById('eCeil').value) || 25000,
            employee_rate: parseFloat(document.getElementById('eEe').value) || 0.75,
            employer_rate: parseFloat(document.getElementById('eEr').value) || 3.25,
            is_applicable: true, is_active: true
          });
          UI.showToast('Success', 'ESI rule added', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function addPt() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">State Code *</label><input class="form-input" id="sCode" placeholder="KA" maxlength="2"></div>
          <div><label class="form-label">Effective From *</label><input class="form-input" type="date" id="sFrom"></div>
        </div>
        <div><label class="form-label">Slabs (JSON) *</label><textarea class="form-input" id="sSlabs" rows="3">[{"up_to": 15000, "amount": 0}, {"up_to": 20000, "amount": 150}, {"amount": 200}]</textarea>
        <p class="muted">Format: [{"up_to": 15000, "amount": 0}, {"amount": 200}] — amount is the monthly professional tax for that bracket.</p></div>
      </div>
    `;
    UI.showModal('New Professional Tax Rule', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const code = document.getElementById('sCode').value.trim().toUpperCase();
        const from = document.getElementById('sFrom').value;
        let slabs;
        try { slabs = JSON.parse(document.getElementById('sSlabs').value); }
        catch (e) { UI.showToast('Error', 'Invalid slabs JSON', 'error'); return; }
        if (!code || !from || !Array.isArray(slabs)) { UI.showToast('Error', 'State, date and slabs are required', 'error'); return; }
        try {
          await API.insert('professional_tax_rules', {
            organization_id: orgId, state_code: code, effective_from: from,
            slabs, is_active: true
          });
          UI.showToast('Success', 'Professional tax rule added', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.PayrollCompliance = { init, load, addTax, addPf, addEsi, addPt };

  document.addEventListener('DOMContentLoaded', init);

})();
