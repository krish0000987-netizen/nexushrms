// ============================================================
// FILE: js/pages/reports.js
// Report Center — live reports: HR, Payroll, ATS, CRM, Field
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, tab = 'hr';

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }
    Layout.renderShell();
    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
    } catch (e) { console.error(e); }
    renderShell();
    renderTab();
    Layout.wireShell();
  }

  function renderShell() {
    const content = document.getElementById('pageContent');
    content.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>Report Center</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Reports</span></div></div>
      </div>
      <div class="tabs">
        <button class="tab-btn ${tab === 'hr' ? 'active' : ''}" onclick="window.NexusHRMS.Reports.setTab('hr')">HR</button>
        <button class="tab-btn ${tab === 'payroll' ? 'active' : ''}" onclick="window.NexusHRMS.Reports.setTab('payroll')">Payroll</button>
        <button class="tab-btn ${tab === 'ats' ? 'active' : ''}" onclick="window.NexusHRMS.Reports.setTab('ats')">Recruitment</button>
        <button class="tab-btn ${tab === 'crm' ? 'active' : ''}" onclick="window.NexusHRMS.Reports.setTab('crm')">CRM</button>
        <button class="tab-btn ${tab === 'field' ? 'active' : ''}" onclick="window.NexusHRMS.Reports.setTab('field')">Field Sales</button>
      </div>
      <div id="tabContent"><div class="spinner-center"><div class="spinner"></div></div></div>
    `;
  }

  function setTab(t) { tab = t; renderShell(); renderTab(); }

  async function renderTab() {
    const el = document.getElementById('tabContent');
    try {
      if (tab === 'hr') await renderHr(el);
      else if (tab === 'payroll') await renderPayroll(el);
      else if (tab === 'ats') await renderAts(el);
      else if (tab === 'crm') await renderCrm(el);
      else await renderField(el);
    } catch (e) {
      el.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  // ============ HR ============
  async function renderHr(el) {
    const [employees, deptStats, attendance, leaves] = await Promise.all([
      API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,employment_status,department_id,joining_date,resignation_date', limit: 1000 }),
      API.query('v_department_stats', { filters: { organization_id: orgId }, limit: 100 }),
      API.query('attendance', { filters: { organization_id: orgId, is_deleted: false }, limit: 500 }),
      API.query('leave_applications', { filters: { organization_id: orgId, is_deleted: false, status: 'approved' }, limit: 500 })
    ]);
    const emps = employees || [];
    const active = emps.filter(e => e.employment_status === 'active' || e.employment_status === 'probation');
    const exits = emps.filter(e => ['resigned', 'terminated'].includes(e.employment_status));
    const year = new Date().getFullYear();

    el.innerHTML = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${emps.length}</div><div class="stat-label">Headcount</div></div>
        <div class="stat-card"><div class="stat-value">${active.length}</div><div class="stat-label">Active</div></div>
        <div class="stat-card"><div class="stat-value">${exits.length}</div><div class="stat-label">Total Exits</div></div>
        <div class="stat-card"><div class="stat-value">${(attendance || []).length}</div><div class="stat-label">Attendance Records</div></div>
      </div>
      <div class="grid-2" style="margin-top:20px">
        <div class="card">
          <div class="card-header"><h3>Department Stats</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Department</th><th>Employees</th><th>Active</th><th>Probation</th><th>Exits (${year})</th></tr></thead><tbody>
            ${(deptStats || []).length === 0 ? '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No data</td></tr>' : deptStats.map(d => `<tr><td>${UI.escapeHtml(d.department_name)}</td><td>${d.total_employees}</td><td>${d.active_employees}</td><td>${d.probation_employees}</td><td>${d.exits_this_year}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Employment Status</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Status</th><th>Count</th></tr></thead><tbody>
            ${Object.entries(emps.reduce((acc, e) => { acc[e.employment_status] = (acc[e.employment_status] || 0) + 1; return acc; }, {})).map(([s, c]) => `<tr><td>${UI.escapeHtml(s)}</td><td>${c}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      </div>
      <div class="card" style="margin-top:20px">
        <div class="card-header"><h3>Leave Utilization (approved)</h3></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Leave Type</th><th>Applications</th><th>Days</th></tr></thead><tbody>
          ${(() => {
            const byType = {};
            (leaves || []).forEach(l => {
              byType[l.leave_type] = byType[l.leave_type] || { count: 0, days: 0 };
              byType[l.leave_type].count++;
              byType[l.leave_type].days += Number(l.total_days || 0);
            });
            const entries = Object.entries(byType);
            return entries.length === 0 ? '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">No approved leaves</td></tr>' : entries.map(([t, v]) => `<tr><td>${UI.escapeHtml(t)}</td><td>${v.count}</td><td>${v.days}</td></tr>`).join('');
          })()}
        </tbody></table></div>
      </div>
    `;
  }

  // ============ PAYROLL ============
  async function renderPayroll(el) {
    const [periods, runs] = await Promise.all([
      API.query('payroll_periods', { filters: { organization_id: orgId }, orderBy: { column: 'end_date', ascending: false }, limit: 50 }),
      API.query('payroll_runs', { filters: { organization_id: orgId, status: { operator: 'neq', operand: 'cancelled' } }, limit: 1000 })
    ]);
    const allRuns = runs || [];
    const totalGross = allRuns.reduce((s, r) => s + (r.gross_salary || 0), 0);
    const totalDed = allRuns.reduce((s, r) => s + (r.total_deductions || 0), 0);
    const totalNet = allRuns.reduce((s, r) => s + (r.net_salary || 0), 0);

    const byPeriod = {};
    allRuns.forEach(r => {
      byPeriod[r.payroll_period_id] = byPeriod[r.payroll_period_id] || { count: 0, gross: 0, deductions: 0, net: 0 };
      byPeriod[r.payroll_period_id].count++;
      byPeriod[r.payroll_period_id].gross += r.gross_salary || 0;
      byPeriod[r.payroll_period_id].deductions += r.total_deductions || 0;
      byPeriod[r.payroll_period_id].net += r.net_salary || 0;
    });

    el.innerHTML = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(totalGross)}</div><div class="stat-label">Total Gross</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(totalDed)}</div><div class="stat-label">Total Deductions</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(totalNet)}</div><div class="stat-label">Net Pay</div></div>
        <div class="stat-card"><div class="stat-value">${allRuns.length}</div><div class="stat-label">Payslips Generated</div></div>
      </div>
      <div class="card" style="margin-top:20px">
        <div class="card-header"><h3>Payroll by Period</h3></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Period</th><th>Employees</th><th>Gross</th><th>Deductions</th><th>Net</th><th>Status</th></tr></thead><tbody>
          ${(periods || []).map(p => {
            const b = byPeriod[p.id];
            return `<tr>
              <td>${UI.escapeHtml(p.name || '')}</td>
              <td>${b ? b.count : 0}</td>
              <td>${UI.formatCurrency(b ? b.gross : 0)}</td>
              <td>${UI.formatCurrency(b ? b.deductions : 0)}</td>
              <td>${UI.formatCurrency(b ? b.net : 0)}</td>
              <td>${UI.statusBadge(p.status)}</td>
            </tr>`;
          }).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">No payroll periods</td></tr>'}
        </tbody></table></div>
      </div>
    `;
  }

  // ============ ATS ============
  async function renderAts(el) {
    const [cands, jobs, applications] = await Promise.all([
      API.query('candidates', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,status,created_at', limit: 1000 }),
      API.query('job_openings', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,title,status,application_count,created_at', limit: 500 }),
      API.query('applications', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,stage,created_at', limit: 1000 })
    ]);
    const candsList = cands || [];
    const stageCounts = candsList.reduce((acc, c) => { acc[c.status] = (acc[c.status] || 0) + 1; return acc; }, {});
    const STAGES = ['new', 'screening', 'shortlisted', 'interview_scheduled', 'interviewed', 'selected', 'offered', 'joined', 'rejected'];

    el.innerHTML = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${candsList.length}</div><div class="stat-label">Total Candidates</div></div>
        <div class="stat-card"><div class="stat-value">${(jobs || []).filter(j => j.status === 'open').length}</div><div class="stat-label">Open Jobs</div></div>
        <div class="stat-card"><div class="stat-value">${(applications || []).length}</div><div class="stat-label">Applications</div></div>
        <div class="stat-card"><div class="stat-value">${candsList.filter(c => c.status === 'joined').length}</div><div class="stat-label">Hired</div></div>
      </div>
      <div class="grid-2" style="margin-top:20px">
        <div class="card">
          <div class="card-header"><h3>Candidate Pipeline</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Stage</th><th>Count</th></tr></thead><tbody>
            ${STAGES.map(s => `<tr><td>${s.replace(/_/g, ' ')}</td><td>${stageCounts[s] || 0}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Job Openings</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Job</th><th>Applications</th><th>Status</th></tr></thead><tbody>
            ${(jobs || []).length === 0 ? '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">No jobs</td></tr>' : jobs.map(j => `<tr><td>${UI.escapeHtml(j.title)}</td><td>${j.application_count ?? 0}</td><td>${UI.statusBadge(j.status)}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      </div>
    `;
  }

  // ============ CRM ============
  async function renderCrm(el) {
    const [leads, deals, coldCalls] = await Promise.all([
      API.query('leads', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,status,estimated_value,created_at', limit: 1000 }),
      API.query('deals', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,stage,value,closed_at', limit: 1000 }),
      API.query('cold_calls', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,outcome,call_duration_seconds,created_at', limit: 1000 })
    ]);
    const leadsList = leads || [];
    const dealsList = deals || [];
    const callsList = coldCalls || [];
    const won = dealsList.filter(d => d.stage === 'closed_won');
    const wonValue = won.reduce((s, d) => s + (d.value || 0), 0);
    const pipeline = dealsList.filter(d => d.stage !== 'closed_won' && d.stage !== 'closed_lost').reduce((s, d) => s + (d.value || 0), 0);

    el.innerHTML = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${leadsList.length}</div><div class="stat-label">Total Leads</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(pipeline)}</div><div class="stat-label">Open Pipeline</div></div>
        <div class="stat-card"><div class="stat-value">${UI.formatCurrency(wonValue)}</div><div class="stat-label">Won Revenue</div></div>
        <div class="stat-card"><div class="stat-value">${callsList.length}</div><div class="stat-label">Cold Calls</div></div>
      </div>
      <div class="grid-2" style="margin-top:20px">
        <div class="card">
          <div class="card-header"><h3>Deal Stages</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Stage</th><th>Deals</th><th>Value</th></tr></thead><tbody>
            ${(['qualification', 'needs_analysis', 'proposal', 'negotiation', 'closed_won', 'closed_lost']).map(s => {
              const d = dealsList.filter(x => x.stage === s);
              return `<tr><td>${s.replace(/_/g, ' ')}</td><td>${d.length}</td><td>${UI.formatCurrency(d.reduce((sum, x) => sum + (x.value || 0), 0))}</td></tr>`;
            }).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Lead Sources</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Source</th><th>Count</th></tr></thead><tbody>
            ${Object.entries(leadsList.reduce((acc, l) => { acc[l.lead_source || 'other'] = (acc[l.lead_source || 'other'] || 0) + 1; return acc; }, {})).map(([s, c]) => `<tr><td>${UI.escapeHtml(s)}</td><td>${c}</td></tr>`).join('') || '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No leads</td></tr>'}
          </tbody></table></div>
        </div>
      </div>
    `;
  }

  // ============ FIELD SALES ============
  async function renderField(el) {
    const [fieldEmps, visits, employees] = await Promise.all([
      API.query('field_employees', { filters: { organization_id: orgId, is_deleted: false }, limit: 300 }),
      API.query('field_visits', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,field_employee_id,status,visit_type,created_at', limit: 1000 }),
      API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,first_name,last_name', limit: 500 })
    ]);
    const visitsList = visits || [];
    const today = new Date().toISOString().slice(0, 10);

    const perEmp = {};
    visitsList.forEach(v => {
      perEmp[v.field_employee_id] = perEmp[v.field_employee_id] || 0;
      perEmp[v.field_employee_id]++;
    });

    const empName = (id) => {
      const fe = (fieldEmps || []).find(x => x.id === id);
      const e = fe ? (employees || []).find(x => x.id === fe.employee_id) : null;
      return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'Unknown';
    };

    el.innerHTML = `
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${(fieldEmps || []).length}</div><div class="stat-label">Field Employees</div></div>
        <div class="stat-card"><div class="stat-value">${visitsList.filter(v => (v.created_at || '').slice(0, 10) === today).length}</div><div class="stat-label">Visits Today</div></div>
        <div class="stat-card"><div class="stat-value">${visitsList.filter(v => v.status === 'completed').length}</div><div class="stat-label">Completed</div></div>
        <div class="stat-card"><div class="stat-value">${visitsList.length}</div><div class="stat-label">Total Visits</div></div>
      </div>
      <div class="grid-2" style="margin-top:20px">
        <div class="card">
          <div class="card-header"><h3>Visits by Employee</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Employee</th><th>Visits</th></tr></thead><tbody>
            ${Object.entries(perEmp).length === 0 ? '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No visits</td></tr>' : Object.entries(perEmp).map(([id, c]) => `<tr><td>${UI.escapeHtml(empName(id))}</td><td>${c}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Visit Types</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Type</th><th>Count</th></tr></thead><tbody>
            ${Object.entries(visitsList.reduce((acc, v) => { acc[v.visit_type] = (acc[v.visit_type] || 0) + 1; return acc; }, {})).map(([t, c]) => `<tr><td>${UI.escapeHtml(t)}</td><td>${c}</td></tr>`).join('') || '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No visits</td></tr>'}
          </tbody></table></div>
        </div>
      </div>
    `;
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Reports = { init, setTab };

  document.addEventListener('DOMContentLoaded', init);

})();
