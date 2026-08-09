// ============================================================
// FILE: js/dashboard/index.js
// Main dashboard — role-based layout, KPIs, widgets
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Sidebar = window.NexusHRMS?.Sidebar;

  let dashboardData = {};
  let isLoading = false;

  // ============================================================
  // INITIALIZATION
  // ============================================================
  async function init() {
    if (!Auth) {
      console.error('Auth module not loaded');
      window.location.href = '/index.html';
      return;
    }

    await Auth.init();

    if (!Auth.user) {
      window.location.href = '/index.html';
      return;
    }

    // Render layout
    renderLayout();

    // Load dashboard data
    await loadDashboardData();

    // Setup event listeners
    setupEventListeners();
  }

  // ============================================================
  // RENDER LAYOUT
  // ============================================================
  function renderLayout() {
    const app = document.getElementById('appLayout');
    if (!app) return;

    const sidebarHtml = Sidebar.renderSidebar();
    const headerHtml = Sidebar.renderHeader();

    app.innerHTML = `
      ${sidebarHtml}
      <div class="main-content" id="mainContent">
        ${headerHtml}
        <div class="page-content" id="pageContent">
          <div class="spinner-center"><div class="spinner"></div></div>
        </div>
      </div>
    `;

    // Update user info
    setTimeout(() => Sidebar.updateSidebarUser(), 100);
  }

  // ============================================================
  // LOAD DASHBOARD DATA
  // ============================================================
  async function loadDashboardData() {
    isLoading = true;
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';

    try {
      // Load common data in parallel
      const [orgId] = await getOrganizationId();

      // Determine which dashboard to show based on roles
      const roleSlugs = Auth.roles.map(r => r.slug);

      if (roleSlugs.includes('owner') || roleSlugs.includes('admin')) {
        await loadOwnerDashboard(content, orgId);
      } else if (roleSlugs.includes('hr') || roleSlugs.includes('hr_manager')) {
        await loadHRDashboard(content, orgId);
      } else if (roleSlugs.includes('manager') || roleSlugs.includes('team_leader')) {
        await loadManagerDashboard(content, orgId);
      } else if (roleSlugs.includes('employee') || roleSlugs.includes('field_employee')) {
        await loadEmployeeDashboard(content, orgId);
      } else if (roleSlugs.includes('sales_manager') || roleSlugs.includes('field_sales_manager')) {
        await loadSalesDashboard(content, orgId);
      } else if (roleSlugs.includes('recruiter')) {
        await loadRecruiterDashboard(content, orgId);
      } else if (roleSlugs.includes('payroll') || roleSlugs.includes('payroll_manager')) {
        await loadPayrollDashboard(content, orgId);
      } else if (roleSlugs.includes('crm_manager') || roleSlugs.includes('crm_executive')) {
        await loadCRMDashboard(content, orgId);
      } else {
        await loadEmployeeDashboard(content, orgId);
      }
    } catch (error) {
      console.error('Dashboard load error:', error);
      content.innerHTML = '<div class="empty-state"><h3>Error loading dashboard</h3><p>' + error.message + '</p></div>';
    } finally {
      isLoading = false;
    }
  }

  async function getOrganizationId() {
    if (Auth.profile?.organization_id) return [Auth.profile.organization_id];
    const result = await API.query('organizations', { select: 'id', limit: 1 });
    return [result?.[0]?.id];
  }

  // ============================================================
  // OWNER / ADMIN DASHBOARD
  // ============================================================
  async function loadOwnerDashboard(container, orgId) {
    // Load all KPI data in parallel
    const [
      employees, attendanceToday, leavesToday, payrollCost, openJobs,
      candidates, leads, customers, tasksPending, fieldVisits, coldCalls
    ] = await Promise.all([
      API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
      API.query('attendance', { filters: { organization_id: orgId, date: new Date().toISOString().split('T')[0] }, count: true }),
      API.query('leave_applications', { filters: { organization_id: orgId, from_date: { operator: 'lte', operand: new Date().toISOString().split('T')[0] }, to_date: { operator: 'gte', operand: new Date().toISOString().split('T')[0] }, status: 'approved' }, count: true }),
      API.query('payroll_runs', { filters: { organization_id: orgId }, select: 'net_salary' }),
      API.query('job_openings', { filters: { organization_id: orgId, status: 'open', is_deleted: false }, count: true }),
      API.query('candidates', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
      API.query('leads', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
      API.query('customers', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
      API.query('tasks', { filters: { organization_id: orgId, status: { operator: 'neq', operand: 'completed' }, is_deleted: false }, count: true }),
      API.query('field_visits', { filters: { organization_id: orgId, check_in_at: { operator: 'gte', operand: new Date().toISOString().split('T')[0] } }, count: true }),
      API.query('cold_calls', { filters: { organization_id: orgId, call_started_at: { operator: 'gte', operand: new Date().toISOString().split('T')[0] } }, count: true })
    ]);

    const totalEmployees = employees?.count || 0;
    const presentToday = attendanceToday?.count || 0;
    const onLeave = leavesToday?.count || 0;
    const totalPayroll = payrollCost?.reduce((s, r) => s + (r.net_salary || 0), 0) || 0;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-left">
          <h2>Owner Dashboard</h2>
          <div class="breadcrumb">
            <a href="/pages/dashboard/index.html">Home</a>
            <span class="breadcrumb-sep">/</span>
            <span>Dashboard</span>
          </div>
        </div>
        <div class="page-header-right">
          <span style="font-size:0.85rem;color:var(--text-secondary)" id="dashDate">${formatDate(new Date())}</span>
        </div>
      </div>

      <div class="page-title">Welcome back${Auth.profile?.first_name ? ', ' + Auth.profile.first_name : ''}</div>
      <p class="page-subtitle">Here's what's happening across your organization today.</p>

      <!-- PRIMARY KPIs -->
      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Total Employees</div>
            <div class="stat-value">${totalEmployees}</div>
            <div class="stat-change up">${presentToday} present today</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Present Today</div>
            <div class="stat-value">${presentToday}</div>
            <div class="stat-change up">${totalEmployees ? Math.round(presentToday/totalEmployees*100) : 0}% attendance</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon yellow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">On Leave Today</div>
            <div class="stat-value">${onLeave}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Payroll Cost</div>
            <div class="stat-value">${UI.formatCurrency(totalPayroll)}</div>
          </div>
        </div>
      </div>

      <!-- SALES & CRM KPIs -->
      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon cyan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Active Leads</div>
            <div class="stat-value">${leads?.count || 0}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Customers</div>
            <div class="stat-value">${customers?.count || 0}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Open Vacancies</div>
            <div class="stat-value">${openJobs || 0}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Pending Tasks</div>
            <div class="stat-value">${tasksPending?.count || 0}</div>
          </div>
        </div>
      </div>

      <!-- RECRUITMENT & FIELD -->
      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Candidates</div>
            <div class="stat-value">${candidates?.count || 0}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Field Visits Today</div>
            <div class="stat-value">${fieldVisits?.count || 0}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon cyan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a12 12 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Cold Calls Today</div>
            <div class="stat-value">${coldCalls?.count || 0}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div>
          <div class="stat-info">
            <div class="stat-label">Performance Overview</div>
            <div class="stat-value" style="font-size:1.1rem">Across all modules</div>
            <div class="stat-change up">Live data from DB</div>
          </div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="card" style="margin-top:24px">
        <div class="card-header">
          <div>
            <div class="card-title">Quick Actions</div>
            <div class="card-subtitle">Frequently used operations</div>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a href="/pages/hrms/employees.html" class="btn btn-primary"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>Add Employee</a>
          <a href="/pages/ats/dashboard.html" class="btn btn-secondary"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/></svg>Add Job Requisition</a>
          <a href="/pages/crm/leads.html" class="btn btn-secondary"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>Add Lead</a>
          <a href="/pages/payroll/index.html" class="btn btn-secondary"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>Run Payroll</a>
        </div>
      </div>
    `;
  }

  // ============================================================
  // HR DASHBOARD
  // ============================================================
  async function loadHRDashboard(container, orgId) {
    const [employees, openJobs, pendingLeaves, pendingTasks] = await Promise.all([
      API.query('employees', { filters: { organization_id: orgId, is_deleted: false, employment_status: { operator: 'neq', operand: 'resigned' } }, count: true }),
      API.query('job_openings', { filters: { organization_id: orgId, status: 'open', is_deleted: false }, count: true }),
      API.query('leave_applications', { filters: { organization_id: orgId, status: 'pending', is_deleted: false }, count: true }),
      API.query('tasks', { filters: { organization_id: orgId, status: { operator: 'neq', operand: 'completed' }, is_deleted: false }, count: true })
    ]);

    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>HR Dashboard</h2></div>
        <div class="page-header-right"><span style="font-size:0.85rem;color:var(--text-secondary)">${formatDate(new Date())}</span></div>
      </div>
      <div class="page-title">HR Overview</div>
      <p class="page-subtitle">Manage your workforce effectively</p>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-info"><div class="stat-label">Total Employees</div><div class="stat-value">${employees?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div><div class="stat-info"><div class="stat-label">Open Positions</div><div class="stat-value">${openJobs || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon yellow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/></svg></div><div class="stat-info"><div class="stat-label">Pending Leaves</div><div class="stat-value">${pendingLeaves?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="stat-info"><div class="stat-label">Pending Tasks</div><div class="stat-value">${pendingTasks?.count || 0}</div></div></div>
      </div>
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Quick Actions</div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a href="/pages/hrms/employees.html" class="btn btn-primary">Manage Employees</a>
          <a href="/pages/ats/dashboard.html" class="btn btn-secondary">Recruitment</a>
          <a href="/pages/hrms/attendance.html" class="btn btn-secondary">Attendance</a>
          <a href="/pages/payroll/index.html" class="btn btn-secondary">Payroll</a>
        </div>
      </div>
    `;
  }

  // ============================================================
  // EMPLOYEE DASHBOARD
  // ============================================================
  async function loadEmployeeDashboard(container, orgId) {
    const employeeId = await getMyEmployeeId();

    if (!employeeId) {
      container.innerHTML = '<div class="empty-state"><h3>Employee profile not found</h3><p>Please contact HR to set up your employee record.</p></div>';
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const [myAttendance, myToday, myLeaveBalance, myTasks, myPendingLeaves, myPayslips, myExpenses] = await Promise.all([
      API.query('attendance', { filters: { employee_id: employeeId, date: { operator: 'gte', operand: getMonthStart() } }, count: true }),
      API.query('attendance', { filters: { employee_id: employeeId, date: todayStr }, limit: 1 }),
      API.query('leave_allocations', { filters: { employee_id: employeeId }, select: 'leave_type_id, allocated_days, used_days, pending_days' }),
      API.query('tasks', { filters: { assigned_to: employeeId, status: { operator: 'neq', operand: 'completed' } }, count: true, orderBy: { column: 'due_date' } }),
      API.query('leave_applications', { filters: { employee_id: employeeId, status: 'pending', is_deleted: false }, count: true }),
      API.query('payslips', { filters: { employee_id: employeeId, is_deleted: false }, orderBy: { column: 'payroll_period_id', ascending: false }, limit: 1 }),
      API.query('expenses', { filters: { employee_id: employeeId, is_deleted: false, approval_status: 'pending' }, count: true })
    ]);

    const availableLeave = myLeaveBalance?.reduce((sum, lb) => sum + (lb.allocated_days - lb.used_days - lb.pending_days), 0) || 0;
    const todayStatus = myToday?.[0]?.status || 'not_marked';
    const statusLabel = { present: 'Present', absent: 'Absent', half_day: 'Half Day', work_from_home: 'Work From Home', late: 'Late', not_marked: 'Not Marked' }[todayStatus] || todayStatus;

    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>My Dashboard</h2></div>
        <div class="page-header-right"><span style="font-size:0.85rem;color:var(--text-secondary)">${formatDate(new Date())}</span></div>
      </div>
      <div class="page-title">Hello${Auth.profile?.first_name ? ', ' + Auth.profile.first_name : ''}</div>
      <p class="page-subtitle">Here's your personal overview</p>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/></svg></div><div class="stat-info"><div class="stat-label">Today's Status</div><div class="stat-value">${statusLabel}</div><div class="stat-change ${todayStatus === 'present' || todayStatus === 'work_from_home' ? 'up' : ''}">${myToday?.[0]?.check_in_at ? 'In at ' + new Date(myToday[0].check_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</div></div></div>
        <div class="stat-card"><div class="stat-icon cyan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/></svg></div><div class="stat-info"><div class="stat-label">Attendance This Month</div><div class="stat-value">${myAttendance?.count || 0} days</div></div></div>
        <div class="stat-card"><div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div><div class="stat-info"><div class="stat-label">Available Leave</div><div class="stat-value">${availableLeave} days</div></div></div>
        <div class="stat-card"><div class="stat-icon orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="stat-info"><div class="stat-label">Pending Tasks</div><div class="stat-value">${myTasks?.count || 0}</div></div></div>
      </div>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon yellow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg></div><div class="stat-info"><div class="stat-label">Pending Leave Requests</div><div class="stat-value">${myPendingLeaves?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div><div class="stat-info"><div class="stat-label">Latest Payslip</div><div class="stat-value" style="font-size:1.05rem">${myPayslips?.[0] ? UI.formatCurrency(myPayslips[0].net_salary) : '--'}</div><div class="stat-change up">${myPayslips?.[0] ? 'Net salary' : 'No payslip yet'}</div></div></div>
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1v8"/><path d="M8 5l4-4 4 4"/><path d="M4 9v12h16V9"/><path d="M8 13h8"/><path d="M8 17h5"/></svg></div><div class="stat-info"><div class="stat-label">Pending Expense Claims</div><div class="stat-value">${myExpenses?.count || 0}</div></div></div>
      </div>
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Quick Actions</div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a href="/pages/hrms/attendance.html" class="btn btn-primary">Mark Attendance</a>
          <a href="/pages/hrms/leave.html" class="btn btn-secondary">Apply Leave</a>
          <a href="/pages/payroll/index.html" class="btn btn-secondary">View Payslips</a>
          <a href="/pages/erp/dashboard.html" class="btn btn-secondary">Submit Expense</a>
        </div>
      </div>
    `;
  }

  // ============================================================
  // MANAGER DASHBOARD
  // ============================================================
  async function loadManagerDashboard(container, orgId) {
    const myEmployeeId = await getMyEmployeeId();
    const teamMembers = await API.query('employees', { filters: { organization_id: orgId, manager_id: myEmployeeId, is_deleted: false }, count: true });
    const teamTasks = await API.query('tasks', { filters: { organization_id: orgId, status: { operator: 'neq', operand: 'completed' }, is_deleted: false }, count: true });
    const pendingLeaveApprovals = await API.query('leave_applications', { filters: { organization_id: orgId, status: 'pending', is_deleted: false }, count: true });

    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>Manager Dashboard</h2></div>
        <div class="page-header-right"><span style="font-size:0.85rem;color:var(--text-secondary)">${formatDate(new Date())}</span></div>
      </div>
      <div class="page-title">Team Overview</div>
      <p class="page-subtitle">Manage your team and track progress</p>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-info"><div class="stat-label">Team Members</div><div class="stat-value">${teamMembers?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="stat-info"><div class="stat-label">Open Tasks</div><div class="stat-value">${teamTasks?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon yellow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg></div><div class="stat-info"><div class="stat-label">Pending Leave Approvals</div><div class="stat-value">${pendingLeaveApprovals?.count || 0}</div></div></div>
      </div>
    `;
  }

  // ============================================================
  // SALES DASHBOARD
  // ============================================================
  async function loadSalesDashboard(container, orgId) {
    const [leads, customers, deals, coldCalls, fieldVisits, employees] = await Promise.all([
      API.query('leads', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,status,estimated_value,lead_source', limit: 1000 }),
      API.query('customers', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
      API.query('deals', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,stage,value,assigned_to', limit: 1000 }),
      API.query('cold_calls', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,outcome,employee_id,call_started_at,created_at', limit: 1000 }),
      API.query('field_visits', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,field_employee_id,status,check_in_at', limit: 1000 }),
      API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,first_name,last_name,user_id', limit: 500 })
    ]);
    const leadsList = leads || [];
    const dealsList = deals || [];
    const callsList = coldCalls || [];
    const visitsList = fieldVisits || [];
    const empList = employees || [];

    const pipelineValue = dealsList.filter(d => d.stage !== 'closed_won' && d.stage !== 'closed_lost').reduce((s, d) => s + (d.value || 0), 0);
    const wonValue = dealsList.filter(d => d.stage === 'closed_won').reduce((s, d) => s + (d.value || 0), 0);
    const activeLeads = leadsList.filter(l => !['won', 'lost', 'converted'].includes(l.status)).length;
    const todayStr = new Date().toISOString().split('T')[0];
    const callsToday = callsList.filter(c => (c.call_started_at || c.created_at || '').slice(0, 10) === todayStr).length;
    const todayVisits = visitsList.filter(v => (v.check_in_at || '').slice(0, 10) === todayStr).length;

    // Per-employee conversion (leads won vs total)
    const perEmp = {};
    leadsList.forEach(l => {
      const key = l.assigned_to || 'unassigned';
      perEmp[key] = perEmp[key] || { total: 0, won: 0 };
      perEmp[key].total++;
      if (l.status === 'won' || l.status === 'converted') perEmp[key].won++;
    });
    const empName = (uid) => {
      if (!uid) return 'Unassigned';
      const e = empList.find(x => x.user_id === uid);
      return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'User';
    };
    const topPerformers = Object.entries(perEmp)
      .map(([uid, v]) => ({ name: empName(uid), ...v, rate: v.total ? Math.round(v.won / v.total * 100) : 0 }))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 5);

    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>Sales Dashboard</h2></div>
        <div class="page-header-right"><span style="font-size:0.85rem;color:var(--text-secondary)">${formatDate(new Date())}</span></div>
      </div>
      <div class="page-title">Sales Overview</div>
      <p class="page-subtitle">Pipeline, activities and team performance — live from the CRM.</p>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-info"><div class="stat-label">Active Leads</div><div class="stat-value">${activeLeads}</div></div></div>
        <div class="stat-card"><div class="stat-icon cyan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg></div><div class="stat-info"><div class="stat-label">Open Pipeline</div><div class="stat-value">${UI.formatCurrency(pipelineValue)}</div></div></div>
        <div class="stat-card"><div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div><div class="stat-info"><div class="stat-label">Won Revenue</div><div class="stat-value">${UI.formatCurrency(wonValue)}</div></div></div>
        <div class="stat-card"><div class="stat-icon orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a12 12 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z"/></svg></div><div class="stat-info"><div class="stat-label">Calls Today</div><div class="stat-value">${callsToday}</div></div></div>
      </div>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div><div class="stat-info"><div class="stat-label">Field Visits Today</div><div class="stat-value">${todayVisits}</div></div></div>
        <div class="stat-card"><div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-info"><div class="stat-label">Customers</div><div class="stat-value">${customers?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div><div class="stat-info"><div class="stat-label">Total Deals</div><div class="stat-value">${dealsList.length}</div></div></div>
        <div class="stat-card"><div class="stat-icon yellow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="stat-info"><div class="stat-label">Total Cold Calls</div><div class="stat-value">${callsList.length}</div></div></div>
      </div>
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Top Performers (by lead conversion)</div></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Employee</th><th>Leads</th><th>Won</th><th>Conversion</th></tr></thead><tbody>
          ${topPerformers.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No lead activity yet</td></tr>' : topPerformers.map(p => `<tr><td>${UI.escapeHtml(p.name)}</td><td>${p.total}</td><td>${p.won}</td><td>${p.rate}%</td></tr>`).join('')}
        </tbody></table></div>
      </div>
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Quick Actions</div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a href="/pages/crm/leads.html" class="btn btn-primary">Add Lead</a>
          <a href="/pages/crm/cold-calls.html" class="btn btn-secondary">Log Cold Call</a>
          <a href="/pages/crm/deals.html" class="btn btn-secondary">Manage Deals</a>
          <a href="/pages/field-sales/dashboard.html" class="btn btn-secondary">Field Sales</a>
        </div>
      </div>
    `;
  }

  async function loadRecruiterDashboard(container, orgId) {
    const [newCandidates, interviewsToday] = await Promise.all([
      API.query('candidates', { filters: { organization_id: orgId, status: 'new', is_deleted: false }, count: true }),
      API.query('interviews', { filters: { organization_id: orgId, scheduled_at: { operator: 'gte', operand: new Date().toISOString().split('T')[0] }, status: 'scheduled' }, count: true })
    ]);

    container.innerHTML = `
      <div class="page-header"><div class="page-header-left"><h2>Recruitment Dashboard</h2></div></div>
      <div class="page-title">Recruitment Overview</div>
      <p class="page-subtitle">Track candidates and interviews</p>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-info"><div class="stat-label">New Candidates</div><div class="stat-value">${newCandidates?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/></svg></div><div class="stat-info"><div class="stat-label">Interviews Today</div><div class="stat-value">${interviewsToday?.count || 0}</div></div></div>
      </div>
    `;
  }

  async function loadPayrollDashboard(container, orgId) {
    const [periods, runs] = await Promise.all([
      API.query('payroll_periods', { filters: { organization_id: orgId }, orderBy: { column: 'end_date', ascending: false }, limit: 50 }),
      API.query('payroll_runs', { filters: { organization_id: orgId, status: { operator: 'neq', operand: 'cancelled' } }, select: 'id,payroll_period_id,gross_salary,total_deductions,net_salary,status', limit: 1000 })
    ]);
    const runsList = runs || [];
    const periodsList = periods || [];
    const totalGross = runsList.reduce((s, r) => s + (r.gross_salary || 0), 0);
    const totalNet = runsList.reduce((s, r) => s + (r.net_salary || 0), 0);
    const pendingPeriod = periodsList.find(p => p.status === 'pending' || p.status === 'processing');

    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>Payroll Dashboard</h2></div>
        <div class="page-header-right"><span style="font-size:0.85rem;color:var(--text-secondary)">${formatDate(new Date())}</span></div>
      </div>
      <div class="page-title">Payroll Overview</div>
      <p class="page-subtitle">Compensation, deductions and statutory contributions — live.</p>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div><div class="stat-info"><div class="stat-label">Gross Payroll</div><div class="stat-value">${UI.formatCurrency(totalGross)}</div></div></div>
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div><div class="stat-info"><div class="stat-label">Net Pay</div><div class="stat-value">${UI.formatCurrency(totalNet)}</div></div></div>
        <div class="stat-card"><div class="stat-icon yellow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="stat-info"><div class="stat-label">Payslips Generated</div><div class="stat-value">${runsList.length}</div></div></div>
        <div class="stat-card"><div class="stat-icon orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg></div><div class="stat-info"><div class="stat-label">Periods</div><div class="stat-value">${periodsList.length}</div><div class="stat-change ${pendingPeriod ? 'up' : ''}">${pendingPeriod ? 'Pending run: ' + (pendingPeriod.name || '') : periodsList[0] ? 'Latest: ' + (periodsList[0].name || '') : ''}</div></div></div>
      </div>
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Recent Payroll Periods</div></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Period</th><th>Runs</th><th>Gross</th><th>Net</th><th>Status</th></tr></thead><tbody>
          ${periodsList.slice(0, 8).length === 0 ? '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No payroll periods yet</td></tr>' : periodsList.slice(0, 8).map(p => {
            const pr = runsList.filter(r => r.payroll_period_id === p.id);
            return `<tr><td>${UI.escapeHtml(p.name || '')}</td><td>${pr.length}</td><td>${UI.formatCurrency(pr.reduce((s, r) => s + (r.gross_salary || 0), 0))}</td><td>${UI.formatCurrency(pr.reduce((s, r) => s + (r.net_salary || 0), 0))}</td><td>${UI.statusBadge(p.status)}</td></tr>`;
          }).join('')}
        </tbody></table></div>
      </div>
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Quick Actions</div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a href="/pages/payroll/index.html" class="btn btn-primary">Run Payroll</a>
          <a href="/pages/payroll/index.html" class="btn btn-secondary">View Payslips</a>
        </div>
      </div>
    `;
  }

  async function loadCRMDashboard(container, orgId) {
    const [leads, customers, deals] = await Promise.all([
      API.query('leads', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
      API.query('customers', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
      API.query('deals', { filters: { organization_id: orgId, is_deleted: false }, count: true })
    ]);

    container.innerHTML = `
      <div class="page-header"><div class="page-header-left"><h2>CRM Dashboard</h2></div></div>
      <div class="page-title">CRM Overview</div>
      <p class="page-subtitle">Manage leads, customers and deals</p>
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/></svg></div><div class="stat-info"><div class="stat-label">Leads</div><div class="stat-value">${leads?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/></svg></div><div class="stat-info"><div class="stat-label">Customers</div><div class="stat-value">${customers?.count || 0}</div></div></div>
        <div class="stat-card"><div class="stat-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg></div><div class="stat-info"><div class="stat-label">Deals</div><div class="stat-value">${deals?.count || 0}</div></div></div>
      </div>
    `;
  }

  // ============================================================
  // EVENT LISTENERS
  // ============================================================
  function setupEventListeners() {
    // Sidebar toggle
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    if (sidebarToggle && sidebar) {
      sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
      });
    }

    // Sidebar navigation — active state
    document.querySelectorAll('.sidebar-link').forEach(link => {
      link.addEventListener('click', () => {
        document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
      });
    });

    // Notifications button
    const notifBtn = document.getElementById('notifBtn');
    if (notifBtn) {
      notifBtn.addEventListener('click', () => {
        const Layout = window.NexusHRMS?.Layout;
        if (Layout && Layout.toggleNotifications) Layout.toggleNotifications();
        else UI.showToast('Notifications', 'You have no new notifications', 'info');
      });
    }

    // Search button
    const searchBtn = document.getElementById('searchBtn');
    if (searchBtn) {
      searchBtn.addEventListener('click', () => {
        const Layout = window.NexusHRMS?.Layout;
        if (Layout && Layout.openSearch) Layout.openSearch();
      });
    }

    // Avatar dropdown
    const headerAvatar = document.getElementById('headerAvatar');
    if (headerAvatar) {
      headerAvatar.addEventListener('click', (e) => {
        e.stopPropagation();
        const dd = document.getElementById('avatarDropdown');
        if (dd) dd.classList.toggle('open');
      });
    }

    document.addEventListener('click', () => {
      const dd = document.getElementById('avatarDropdown');
      if (dd) dd.classList.remove('open');
    });

    // Notification badge
    const Layout = window.NexusHRMS?.Layout;
    if (Layout && Layout.loadNotificationBadge) {
      setTimeout(() => Layout.loadNotificationBadge(), 500);
    }
  }

  // ============================================================
  // HELPERS
  // ============================================================
  function getMonthStart() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01';
  }

  async function getMyEmployeeId() {
    const client = window.NexusHRMS?.getClient();
    if (!client || !Auth.user) return null;

    const empResult = await client
      .from('employees')
      .select('id')
      .eq('user_id', Auth.user.id)
      .maybeSingle();

    return empResult?.data?.id || null;
  }

  // ============================================================
  // BOOT
  // ============================================================
  document.addEventListener('DOMContentLoaded', init);

})();
