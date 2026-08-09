// ============================================================
// FILE: js/pages/payroll.js
// Payroll management — periods, runs (via calculate_employee_payroll
// RPC), payslips, approval, compliance links
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null;
  let periods = [], runs = [], myPayslips = [], myEmployeeId = null;
  let selectedPeriodId = null;

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }

    Layout.renderShell();
    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
      const emp = await API.query('employees', { filters: { user_id: Auth.user.id }, limit: 1 });
      myEmployeeId = emp?.[0]?.id || null;
    } catch (e) { console.error(e); }

    await loadPayrollData();
    Layout.wireShell();
  }

  async function loadPayrollData() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';

    try {
      const isPayrollAdmin = Auth.roles.some(r => ['owner','admin','hr','hr_manager','payroll','payroll_manager','accountant'].includes(r.slug));

      if (isPayrollAdmin) {
        periods = await API.query('payroll_periods', {
          filters: { organization_id: orgId },
          orderBy: { column: 'start_date', ascending: false }
        }) || [];
        if (periods.length && !selectedPeriodId) selectedPeriodId = periods[0].id;
        if (selectedPeriodId) {
          runs = await API.query('payroll_runs', {
            select: '*, employees(first_name, last_name, employee_id)',
            filters: { organization_id: orgId, payroll_period_id: selectedPeriodId },
            orderBy: { column: 'created_at', ascending: true }
          }) || [];
        }
      }

      if (myEmployeeId) {
        myPayslips = await API.query('payslips', {
          select: '*, payroll_runs(earnings, deductions, status, gross_salary, total_deductions, net_salary, employee_id), payroll_periods(name, start_date, end_date)',
          filters: { employee_id: myEmployeeId },
          orderBy: { column: 'created_at', ascending: false },
          limit: 12
        }) || [];
      }

      renderPayrollPage();
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + error.message + '</p></div>';
    }
  }

  function renderPayrollPage() {
    const content = document.getElementById('pageContent');
    const isPayrollAdmin = Auth.roles.some(r => ['owner','admin','hr','hr_manager','payroll','payroll_manager','accountant'].includes(r.slug));

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Payroll</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Payroll</span></div></div>
        <div class="page-header-right">
          ${isPayrollAdmin ? '<button class="btn btn-primary" onclick="window.NexusHRMS.Payroll.newPeriod()">+ New Payroll Period</button>' : ''}
          <a href="/pages/payroll/compliance.html" class="btn btn-secondary">Compliance</a>
          <a href="/pages/payroll/salary-structures.html" class="btn btn-secondary">Salary Structures</a>
        </div>
      </div>
    `;

    if (isPayrollAdmin) {
      // Periods + runs
      html += `
        <div class="page-title">Payroll Periods</div>
        <p class="page-subtitle">Create periods, run calculations, generate and approve payslips</p>
      `;

      if (periods.length === 0) {
        html += '<div class="empty-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg><h3>No payroll periods yet</h3><p>Create a payroll period to start processing salaries.</p></div>';
      } else {
        html += `
          <div class="card">
            <div class="table-container">
              <table class="data-table">
                <thead><tr><th>Period</th><th>Name</th><th>Payment Date</th><th>Status</th><th>Runs</th><th>Actions</th></tr></thead>
                <tbody>
                  ${periods.map(p => `
                    <tr>
                      <td>${UI.formatDate(p.start_date)} — ${UI.formatDate(p.end_date)}</td>
                      <td>${UI.escapeHtml(p.name)}</td>
                      <td>${UI.formatDate(p.payment_date)}</td>
                      <td>${UI.statusBadge(p.status)}${p.is_locked ? ' <span class="badge badge-gray">Locked</span>' : ''}</td>
                      <td>${p.id === selectedPeriodId ? runs.length : ''}</td>
                      <td>
                        <button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.Payroll.selectPeriod('${p.id}')">${p.id === selectedPeriodId ? 'Selected' : 'Select'}</button>
                        ${p.is_locked ? '' : `<button class="btn btn-sm btn-primary" onclick="window.NexusHRMS.Payroll.runPayroll('${p.id}')">Run Payroll</button>`}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;

        // Runs for selected period
        html += `
          <div class="page-title" style="margin-top:24px">Payroll Runs</div>
          <p class="page-subtitle">${selectedPeriodId ? (runs.length + ' employee runs in selected period') : 'Select a period to see runs'}</p>
        `;

        if (selectedPeriodId) {
          html += `
            <div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap">
              <button class="btn btn-sm btn-primary" onclick="window.NexusHRMS.Payroll.generatePayslips('${selectedPeriodId}')">Generate Payslips</button>
              <button class="btn btn-sm btn-success" onclick="window.NexusHRMS.Payroll.approvePeriod('${selectedPeriodId}')">Approve All</button>
              <button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.Payroll.lockPeriod('${selectedPeriodId}')">Lock Period</button>
            </div>
          `;

          if (runs.length === 0) {
            html += '<div class="empty-state"><h3>No runs yet</h3><p>Click "Run Payroll" on the period above to calculate salaries.</p></div>';
          } else {
            html += `
              <div class="card">
                <div class="table-container">
                  <table class="data-table">
                    <thead><tr><th>Employee</th><th>Gross</th><th>Deductions</th><th>Net</th><th>Days (P/L)</th><th>Status</th></tr></thead>
                    <tbody>
                      ${runs.map(r => {
                        const e = r.employees || {};
                        const name = ((e.first_name || '') + ' ' + (e.last_name || '')).trim() || (e.employee_id || '--');
                        return `<tr>
                          <td>${UI.escapeHtml(name)}</td>
                          <td>${UI.formatCurrency(r.gross_salary)}</td>
                          <td>${UI.formatCurrency(r.total_deductions)}</td>
                          <td><strong>${UI.formatCurrency(r.net_salary)}</strong></td>
                          <td>${r.present_days || 0} / ${r.loss_of_pay_days || 0}</td>
                          <td>${UI.statusBadge(r.status || 'draft')}</td>
                        </tr>`;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            `;
          }
        }
      }
    }

    // My payslips
    html += `
      <div class="page-title" style="margin-top:24px">My Payslips</div>
      <p class="page-subtitle">${myPayslips.length} payslips</p>
    `;

    if (myPayslips.length > 0) {
      html += `
        <div class="card">
          <div class="table-container">
            <table class="data-table">
              <thead><tr><th>Period</th><th>Gross</th><th>Deductions</th><th>Net Pay</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${myPayslips.map(p => {
                  const run = p.payroll_runs || {};
                  return `
                  <tr>
                    <td>${p.payroll_periods ? UI.escapeHtml(p.payroll_periods.name || '') : (UI.formatDate(p.payroll_periods?.start_date) + ' — ' + UI.formatDate(p.payroll_periods?.end_date))}</td>
                    <td>${UI.formatCurrency(run.gross_salary ?? p.gross_salary)}</td>
                    <td>${UI.formatCurrency(run.total_deductions ?? p.total_deductions)}</td>
                    <td><strong>${UI.formatCurrency(run.net_salary ?? p.net_salary)}</strong></td>
                    <td>${UI.statusBadge(run.status || 'paid')}</td>
                    <td><button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.Payroll.viewPayslip('${p.id}')">View</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      html += '<div class="empty-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg><h3>No payslips yet</h3><p>Your payslips will appear here once payroll is processed.</p></div>';
    }

    // Indian Payroll Compliance notice
    html += `
      <div class="card" style="margin-top:24px;border-left:4px solid var(--accent)">
        <div class="card-header"><div class="card-title">Indian Payroll Compliance</div><div class="card-subtitle">Configurable statutory rules</div></div>
        <p style="font-size:0.9rem;color:var(--text-secondary)">This system supports configurable Indian payroll rules including PF, ESI, Professional Tax, and TDS. Tax slabs, PF rates, and ESI thresholds are stored as configuration tables and can be updated when rules change. <strong>Always verify compliance settings against current regulations before processing payroll.</strong></p>
        <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap">
          <a href="/pages/payroll/compliance.html" class="btn btn-secondary">Configure Compliance</a>
          <a href="/pages/payroll/salary-structures.html" class="btn btn-secondary">Salary Structures</a>
        </div>
      </div>
    `;

    content.innerHTML = html;
  }

  // ============================================================
  // ADMIN ACTIONS
  // ============================================================
  function newPeriod() {
    const now = new Date();
    const monthName = now.toLocaleString('en-IN', { month: 'long' });
    const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Period Name</label><input class="form-input" id="ppName" value="${monthName} ${now.getFullYear()}" placeholder="e.g. July 2026"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Start Date</label><input class="form-input" type="date" id="ppStart" value="${defaultStart}"></div>
          <div><label class="form-label">End Date</label><input class="form-input" type="date" id="ppEnd" value="${defaultEnd}"></div>
        </div>
        <div><label class="form-label">Payment Date</label><input class="form-input" type="date" id="ppPay"></div>
      </div>
    `;

    UI.showModal('Create Payroll Period', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        try {
          const inserted = await API.insert('payroll_periods', {
            organization_id: orgId,
            name: document.getElementById('ppName').value.trim(),
            start_date: document.getElementById('ppStart').value,
            end_date: document.getElementById('ppEnd').value,
            payment_date: document.getElementById('ppPay').value || null,
            status: 'open',
            month: new Date(document.getElementById('ppStart').value).getMonth() + 1,
            fiscal_year: String(new Date(document.getElementById('ppStart').value).getFullYear())
          });
          selectedPeriodId = inserted.id;
          UI.showToast('Success', 'Payroll period created', 'success');
          close();
          loadPayrollData();
        } catch (e) {
          UI.showToast('Error', e.message, 'error');
        }
      }
    });
  }

  function selectPeriod(id) {
    selectedPeriodId = id;
    loadPayrollData();
  }

  async function runPayroll(periodId) {
    const period = periods.find(p => p.id === periodId);
    if (!period) return;

    const doRun = await UI.confirm('Run Payroll', 'Calculate salaries for all employees with active salary assignments in ' + period.name + '?');
    if (!doRun) return;

    UI.showToast('Info', 'Calculating payroll... this may take a moment', 'info');
    try {
      const client = window.NexusHRMS.getClient();
      const employees = await API.query('employees', {
        select: 'id, employee_id',
        filters: { organization_id: orgId, is_deleted: false, is_active: true, employment_status: { operator: 'neq', operand: 'resigned' } }
      }) || [];

      // Only employees with an active salary assignment
      const assignments = await API.query('employee_salary_assignments', {
        filters: { organization_id: orgId, is_active: true },
        select: 'employee_id, ctc, gross_salary'
      }) || [];
      const assignedIds = new Set(assignments.map(a => a.employee_id));

      let done = 0, skipped = 0;
      for (const emp of employees) {
        if (!assignedIds.has(emp.id)) { skipped++; continue; }
        const { data, error } = await client.rpc('calculate_employee_payroll', {
          p_organization_id: orgId,
          p_employee_id: emp.id,
          p_payroll_period_id: periodId
        });
        if (error || !data || data.error) {
          skipped++;
          continue;
        }
        // Upsert run
        const existing = await API.query('payroll_runs', {
          filters: { organization_id: orgId, payroll_period_id: periodId, employee_id: emp.id },
          limit: 1
        });
        const record = {
          organization_id: orgId,
          payroll_period_id: periodId,
          employee_id: emp.id,
          earnings: data.earnings || [],
          deductions: data.deductions || [],
          employer_contributions: data.employer_contributions || [],
          gross_salary: data.gross_salary || 0,
          total_deductions: data.total_deductions || 0,
          net_salary: data.net_salary || 0,
          working_days: data.working_days || 0,
          present_days: data.present_days || 0,
          leave_days: data.leave_days || 0,
          overtime_hours: data.overtime_hours || 0,
          overtime_amount: data.overtime_amount || 0,
          loss_of_pay_days: data.loss_of_pay_days || 0,
          status: 'calculated'
        };
        if (existing?.[0]) {
          await API.update('payroll_runs', existing[0].id, record);
        } else {
          await API.insert('payroll_runs', record);
        }
        done++;
      }

      try {
        await API.update('payroll_periods', periodId, { status: 'processing' });
      } catch (e3) {}

      UI.showToast('Success', `Payroll calculated for ${done} employees (${skipped} skipped)`, 'success');
      loadPayrollData();
    } catch (error) {
      UI.showToast('Error', error.message, 'error');
    }
  }

  async function generatePayslips(periodId) {
    try {
      const periodRuns = await API.query('payroll_runs', {
        filters: { organization_id: orgId, payroll_period_id: periodId, status: 'calculated' }
      }) || [];

      if (periodRuns.length === 0) { UI.showToast('Info', 'No calculated runs to generate payslips for', 'warning'); return; }

      let created = 0;
      for (const run of periodRuns) {
        const existing = await API.query('payslips', {
          filters: { payroll_run_id: run.id, employee_id: run.employee_id },
          limit: 1
        });
        if (existing?.[0]) continue;
        const payslip = await API.insert('payslips', {
          organization_id: orgId,
          payroll_run_id: run.id,
          employee_id: run.employee_id,
          payroll_period_id: periodId,
          gross_salary: run.gross_salary,
          total_deductions: run.total_deductions,
          net_salary: run.net_salary,
          payslip_number: 'PS-' + (run.employee_id || '').slice(0, 8) + '-' + periodId.slice(0, 6)
        });
        // Items
        const items = [];
        (run.earnings || []).forEach((e, i) => items.push({ payslip_id: payslip.id, component_name: e.name, component_type: 'earning', amount: e.amount, display_order: i }));
        (run.deductions || []).forEach((d, i) => items.push({ payslip_id: payslip.id, component_name: d.name, component_type: 'deduction', amount: d.amount, display_order: i + 100 }));
        if (items.length) {
          const client = window.NexusHRMS.getClient();
          await client.from('payslip_items').insert(items);
        }
        created++;
      }

      // Mark runs approved-ready and period completed
      await API.update('payroll_periods', periodId, { status: 'completed' });
      UI.showToast('Success', created + ' payslips generated', 'success');
      loadPayrollData();
    } catch (error) {
      UI.showToast('Error', error.message, 'error');
    }
  }

  async function approvePeriod(periodId) {
    try {
      const periodRuns = await API.query('payroll_runs', {
        filters: { organization_id: orgId, payroll_period_id: periodId }
      }) || [];
      for (const r of periodRuns) {
        if (r.status !== 'approved') {
          await API.update('payroll_runs', r.id, { status: 'approved', approved_by: Auth.user?.id, approved_at: new Date().toISOString() });
        }
      }
      await API.update('payroll_periods', periodId, { status: 'locked' });
      UI.showToast('Success', 'Payroll period approved and locked', 'success');
      loadPayrollData();
    } catch (e) { UI.showToast('Error', e.message, 'error'); }
  }

  async function lockPeriod(periodId) {
    try {
      await API.update('payroll_periods', periodId, { is_locked: true, status: 'locked', locked_by: Auth.user?.id, locked_at: new Date().toISOString() });
      UI.showToast('Success', 'Payroll period locked', 'success');
      loadPayrollData();
    } catch (e) { UI.showToast('Error', e.message, 'error'); }
  }

  // ============================================================
  // PAYSLIP VIEW
  // ============================================================
  async function viewPayslip(id) {
    let payslip = myPayslips.find(p => p.id === id);
    if (!payslip) {
      // Admin viewing another employee's payslip
      const res = await API.query('payslips', {
        select: '*, payroll_runs(earnings, deductions, status, gross_salary, total_deductions, net_salary), payroll_periods(name, start_date, end_date)',
        filters: { id: id },
        limit: 1
      });
      payslip = res?.[0];
    }
    if (!payslip) { UI.showToast('Error', 'Payslip not found', 'error'); return; }

    const run = payslip.payroll_runs || {};
    const earnings = (run.earnings || []).filter(e => e && e.amount != null);
    const deductions = (run.deductions || []).filter(d => d && d.amount != null);
    const periodLabel = payslip.payroll_periods?.name || (UI.formatDate(payslip.payroll_periods?.start_date) + ' — ' + UI.formatDate(payslip.payroll_periods?.end_date));

    const earningRows = earnings.map(e => `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:0.9rem"><span>${UI.escapeHtml(e.name)}</span><span>${UI.formatCurrency(e.amount)}</span></div>`).join('');
    const deductionRows = deductions.map(d => `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:0.9rem"><span>${UI.escapeHtml(d.name)}</span><span>${UI.formatCurrency(d.amount)}</span></div>`).join('');

    const content = `
      <div style="display:grid;gap:16px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h3 style="margin:0">Payslip</h3>
          <span style="color:var(--text-muted)">${UI.escapeHtml(periodLabel)} · ${UI.statusBadge(run.status || 'paid')}</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
          <div class="card" style="padding:16px">
            <div style="font-weight:600;margin-bottom:12px;color:var(--success)">Earnings</div>
            ${earningRows || '<div style="font-size:0.9rem;color:var(--text-muted)">No earnings</div>'}
            <div style="display:flex;justify-content:space-between;padding:8px 0 0;font-weight:600;border-top:1px solid var(--border)"><span>Gross</span><span>${UI.formatCurrency(run.gross_salary ?? payslip.gross_salary)}</span></div>
          </div>
          <div class="card" style="padding:16px">
            <div style="font-weight:600;margin-bottom:12px;color:var(--error)">Deductions</div>
            ${deductionRows || '<div style="font-size:0.9rem;color:var(--text-muted)">No deductions</div>'}
            <div style="display:flex;justify-content:space-between;padding:8px 0 0;font-weight:600;border-top:1px solid var(--border)"><span>Total Deductions</span><span>${UI.formatCurrency(run.total_deductions ?? payslip.total_deductions)}</span></div>
          </div>
        </div>
        <div style="text-align:right;padding:16px;background:var(--bg-light);border-radius:var(--radius-md)">
          <span style="font-size:1.1rem;font-weight:600;color:var(--text-secondary)">Net Pay: </span>
          <span style="font-size:1.5rem;font-weight:700;color:var(--success)">${UI.formatCurrency(run.net_salary ?? payslip.net_salary)}</span>
        </div>
      </div>
    `;

    UI.showModal('Payslip Details', content, { showCancel: false, confirmText: 'Close', size: 'lg' });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Payroll = { init, newPeriod, selectPeriod, runPayroll, generatePayslips, approvePeriod, lockPeriod, viewPayslip };

  document.addEventListener('DOMContentLoaded', init);

})();
