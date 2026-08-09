// ============================================================
// FILE: js/pages/employees.js
// Employee management page — list, search, filter, CRUD
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let employees = [];
  let filteredEmployees = [];
  let departments = [];
  let designations = [];
  let orgId = null;

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }

    Layout.renderShell();

    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
      departments = await API.query('departments', { filters: { organization_id: orgId, is_active: true }, orderBy: { column: 'name', ascending: true } }) || [];
      designations = await API.query('designations', { filters: { organization_id: orgId, is_active: true }, orderBy: { column: 'name', ascending: true } }) || [];
    } catch (e) { console.error(e); }

    await loadEmployees();
    Layout.wireShell();
  }

  async function loadEmployees() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';

    try {
      employees = await API.query('employees', {
        select: '*, departments(name), designations(name), managers:employees!manager_id(first_name, last_name)',
        filters: { organization_id: orgId, is_deleted: false },
        orderBy: { column: 'first_name', ascending: true }
      }) || [];
      filteredEmployees = [...employees];
      renderEmployeeList();
    } catch (error) {
      // Fallback without joins (older schema)
      try {
        employees = await API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'first_name', ascending: true } }) || [];
        filteredEmployees = [...employees];
        renderEmployeeList();
      } catch (e2) {
        content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + error.message + '</p></div>';
      }
    }
  }

  function deptName(emp) {
    if (emp.departments?.name) return emp.departments.name;
    return emp.department_name || '';
  }

  function desigName(emp) {
    if (emp.designations?.name) return emp.designations.name;
    return emp.designation_name || '';
  }

  function renderEmployeeList() {
    const content = document.getElementById('pageContent');
    const canCreate = Auth.hasPermission('hrms', 'create') || Auth.hasPermission('employees', 'create');

    const deptOptions = departments.map(function(d) {
      return `<option value="${d.id}">${UI.escapeHtml(d.name)}</option>`;
    }).join('');

    let html = `
      <div class="page-header">
        <div class="page-header-left">
          <h2>Employees</h2>
          <div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Employees</span></div>
        </div>
        <div class="page-header-right">
          ${canCreate ? '<button class="btn btn-primary" onclick="window.NexusHRMS.Employees.openModal()">+ Add Employee</button>' : ''}
        </div>
      </div>
      <p class="page-subtitle">${filteredEmployees.length} employee${filteredEmployees.length !== 1 ? 's' : ''} found</p>
      <div class="filter-bar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="searchInput" placeholder="Search employees..." oninput="window.NexusHRMS.Employees.search(this.value)">
        </div>
        <select class="filter-select" id="deptFilter" onchange="window.NexusHRMS.Employees.filterByDept(this.value)">
          <option value="">All Departments</option>
          ${deptOptions}
        </select>
        <select class="filter-select" id="statusFilter" onchange="window.NexusHRMS.Employees.filterByStatus(this.value)">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="probation">Probation</option>
          <option value="suspended">Suspended</option>
          <option value="resigned">Resigned</option>
          <option value="terminated">Terminated</option>
        </select>
      </div>
      <div class="employee-grid" id="employeeGrid"></div>
    `;

    content.innerHTML = html;
    renderEmployeeCards();
  }

  function renderEmployeeCards() {
    const grid = document.getElementById('employeeGrid');
    if (!grid) return;

    if (filteredEmployees.length === 0) {
      grid.innerHTML = UI.emptyState(
        '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>',
        'No employees found', 'Get started by adding your first employee.',
        'Add Employee', 'window.NexusHRMS.Employees.openModal()'
      );
      return;
    }

    grid.innerHTML = filteredEmployees.map(emp => {
      const initials = UI.getInitials(emp.first_name, emp.last_name);
      const fullName = UI.escapeHtml((emp.first_name || '') + ' ' + (emp.last_name || '')).trim() || 'Unknown';
      const designation = UI.escapeHtml(desigName(emp));
      const department = UI.escapeHtml(deptName(emp));
      const email = emp.email || '';
      const status = emp.employment_status || 'active';

      return `
        <div class="employee-card">
          <div class="employee-card-header">
            <div class="employee-avatar">${initials}</div>
            <div class="employee-card-info">
              <h4>${fullName}</h4>
              <p>${designation}</p>
            </div>
          </div>
          <div class="employee-card-meta">
            ${department ? '<span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg> ' + department + '</span>' : ''}
            ${email ? '<span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg> ${UI.escapeHtml(email)}</span>' : ''}
            ${emp.employee_id ? '<span>ID: ' + UI.escapeHtml(emp.employee_id) + '</span>' : ''}
          </div>
          <div style="margin-top:10px">${UI.statusBadge(status)}</div>
          <div class="employee-card-actions">
            <button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.Employees.view('${emp.id}')">View</button>
            ${Auth.hasPermission('hrms', 'update') ? `<button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.Employees.edit('${emp.id}')">Edit</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  // ============================================================
  // SEARCH / FILTER
  // ============================================================
  function search(query) {
    const q = query.toLowerCase().trim();
    if (!q) { filteredEmployees = [...employees]; }
    else {
      filteredEmployees = employees.filter(emp =>
        (emp.first_name || '').toLowerCase().includes(q) ||
        (emp.last_name || '').toLowerCase().includes(q) ||
        (emp.email || '').toLowerCase().includes(q) ||
        (emp.employee_id || '').toLowerCase().includes(q) ||
        deptName(emp).toLowerCase().includes(q) ||
        desigName(emp).toLowerCase().includes(q)
      );
    }
    renderEmployeeCards();
  }

  function filterByDept(deptId) {
    if (!deptId) { filteredEmployees = [...employees]; }
    else { filteredEmployees = employees.filter(e => e.department_id === deptId); }
    renderEmployeeCards();
  }

  function filterByStatus(status) {
    if (!status) { filteredEmployees = [...employees]; }
    else { filteredEmployees = employees.filter(e => e.employment_status === status); }
    renderEmployeeCards();
  }

  // ============================================================
  // CRUD
  // ============================================================
  async function openModal(employeeId) {
    const isEdit = !!employeeId;
    const emp = isEdit ? employees.find(e => e.id === employeeId) : null;

    const deptOptions = ['', ...departments.map(d => d.id)].map(function(id) {
      const d = departments.find(function(x) { return x.id === id; });
      if (!d) return '<option value="">Select department</option>';
      return `<option value="${d.id}" ${emp && emp.department_id === d.id ? 'selected' : ''}>${UI.escapeHtml(d.name)}</option>`;
    }).join('');

    const desigOptions = ['', ...designations.map(d => d.id)].map(function(id) {
      const d = designations.find(function(x) { return x.id === id; });
      if (!d) return '<option value="">Select designation</option>';
      return `<option value="${d.id}" ${emp && emp.designation_id === d.id ? 'selected' : ''}>${UI.escapeHtml(d.name)}</option>`;
    }).join('');

    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">First Name *</label><input class="form-input" id="empFirstName" value="${UI.escapeHtml(emp?.first_name || '')}" placeholder="First name"></div>
          <div><label class="form-label">Last Name</label><input class="form-input" id="empLastName" value="${UI.escapeHtml(emp?.last_name || '')}" placeholder="Last name"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Email</label><input class="form-input" type="email" id="empEmail" value="${UI.escapeHtml(emp?.email || '')}" placeholder="email@company.com"></div>
          <div><label class="form-label">Phone</label><input class="form-input" id="empPhone" value="${UI.escapeHtml(emp?.phone || '')}" placeholder="+91 98765 43210"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Department</label><select class="form-input" id="empDept">${deptOptions}</select></div>
          <div><label class="form-label">Designation</label><select class="form-input" id="empDesignation">${desigOptions}</select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Employee ID *</label><input class="form-input" id="empCode" value="${UI.escapeHtml(emp?.employee_id || '')}" placeholder="EMP-001"></div>
          <div><label class="form-label">Status</label><select class="form-input" id="empStatus"><option value="active" ${emp?.employment_status === 'active' ? 'selected' : ''}>Active</option><option value="probation" ${emp?.employment_status === 'probation' ? 'selected' : ''}>Probation</option><option value="suspended" ${emp?.employment_status === 'suspended' ? 'selected' : ''}>Suspended</option><option value="resigned" ${emp?.employment_status === 'resigned' ? 'selected' : ''}>Resigned</option><option value="terminated" ${emp?.employment_status === 'terminated' ? 'selected' : ''}>Terminated</option></select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Joining Date</label><input class="form-input" type="date" id="empJoining" value="${emp?.joining_date || ''}"></div>
          <div><label class="form-label">Employment Type</label><select class="form-input" id="empType"><option value="full_time" ${emp?.employment_type === 'full_time' ? 'selected' : ''}>Full Time</option><option value="part_time" ${emp?.employment_type === 'part_time' ? 'selected' : ''}>Part Time</option><option value="contract" ${emp?.employment_type === 'contract' ? 'selected' : ''}>Contract</option><option value="intern" ${emp?.employment_type === 'intern' ? 'selected' : ''}>Intern</option><option value="consultant" ${emp?.employment_type === 'consultant' ? 'selected' : ''}>Consultant</option></select></div>
        </div>
      </div>
    `;

    const modal = UI.showModal(isEdit ? 'Edit Employee' : 'Add Employee', formHtml, {
      confirmText: isEdit ? 'Update' : 'Create',
      onConfirm: async (close) => {
        const firstName = document.getElementById('empFirstName').value.trim();
        if (!firstName) { UI.showToast('Error', 'First name is required', 'error'); return; }
        const record = {
          first_name: firstName,
          last_name: document.getElementById('empLastName').value.trim(),
          email: document.getElementById('empEmail').value.trim() || null,
          phone: document.getElementById('empPhone').value.trim() || null,
          department_id: document.getElementById('empDept').value || null,
          designation_id: document.getElementById('empDesignation').value || null,
          employee_id: document.getElementById('empCode').value.trim(),
          employment_status: document.getElementById('empStatus').value,
          employment_type: document.getElementById('empType').value,
          joining_date: document.getElementById('empJoining').value || null,
          organization_id: orgId
        };

        try {
          if (isEdit) {
            await API.update('employees', employeeId, record);
            UI.showToast('Success', 'Employee updated successfully', 'success');
          } else {
            await API.insert('employees', record);
            UI.showToast('Success', 'Employee created successfully', 'success');
            if (Auth.user) window.NexusHRMS.Layout.notify([Auth.user.id], 'system', 'Employee created', firstName + ' added to the organization.');
          }
          close();
          loadEmployees();
        } catch (error) {
          UI.showToast('Error', error.message, 'error');
        }
      }
    });
  }

  async function view(employeeId) {
    const emp = employees.find(e => e.id === employeeId);
    if (!emp) return;
    const fullName = UI.escapeHtml((emp.first_name || '') + ' ' + (emp.last_name || '')).trim();
    const manager = emp.managers ? ((emp.managers.first_name || '') + ' ' + (emp.managers.last_name || '')).trim() : '';
    const content = `
      <div style="display:grid;gap:16px">
        <div style="display:flex;align-items:center;gap:14px">
          <div class="employee-avatar" style="width:64px;height:64px;font-size:1.5rem">${UI.getInitials(emp.first_name, emp.last_name)}</div>
          <div><h3 style="margin:0">${fullName}</h3><p style="margin:4px 0 0;color:var(--text-secondary)">${UI.escapeHtml(desigName(emp))} · ${UI.escapeHtml(deptName(emp))}</p></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          ${emp.email ? '<div><span class="form-label">Email</span><div>' + UI.escapeHtml(emp.email) + '</div></div>' : ''}
          ${emp.phone ? '<div><span class="form-label">Phone</span><div>' + UI.escapeHtml(emp.phone) + '</div></div>' : ''}
          ${emp.employee_id ? '<div><span class="form-label">Employee ID</span><div>' + UI.escapeHtml(emp.employee_id) + '</div></div>' : ''}
          ${emp.joining_date ? '<div><span class="form-label">Joining Date</span><div>' + UI.formatDate(emp.joining_date) + '</div></div>' : ''}
          ${manager ? '<div><span class="form-label">Reporting Manager</span><div>' + UI.escapeHtml(manager) + '</div></div>' : ''}
          <div><span class="form-label">Status</span><div style="margin-top:4px">${UI.statusBadge(emp.employment_status || 'active')}</div></div>
        </div>
      </div>
    `;
    UI.showModal('Employee Details', content, { showCancel: false, confirmText: 'Close' });
  }

  function edit(employeeId) {
    openModal(employeeId);
  }

  // ============================================================
  // EXPORT
  // ============================================================
  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Employees = { init, search, filterByDept, filterByStatus, openModal, view, edit };

  document.addEventListener('DOMContentLoaded', init);

})();
