// ============================================================
// FILE: js/components/sidebar.js
// Sidebar navigation — role-based menu items
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;

  // Module visibility by role
  const MODULES = {
    dashboard:    { label: 'Dashboard',     icon: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>', roles: ['owner','admin','hr','manager','employee','sales_manager','field_employee','recruiter','payroll','crm_executive','operations_manager','auditor'], href: 'dashboard/index.html' },
    hrms:         { label: 'Employees',     icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', roles: ['owner','admin','hr','manager','operations_manager'], href: 'hrms/employees.html' },
    attendance:   { label: 'Attendance',    icon: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', roles: ['owner','admin','hr','manager','employee'], href: 'hrms/attendance.html' },
    leave:        { label: 'Leave',         icon: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>', roles: ['owner','admin','hr','manager','employee'], href: 'hrms/leave.html' },
    tasks:        { label: 'Tasks',         icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>', roles: ['owner','admin','hr','manager','employee','sales_manager','field_employee'], href: 'hrms/tasks.html' },
    payroll:      { label: 'Payroll',       icon: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>', roles: ['owner','admin','hr','payroll_manager','payroll','accountant'], href: 'payroll/index.html' },
    recruitment:  { label: 'Recruitment',   icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>', roles: ['owner','admin','hr','hr_manager','recruiter'], href: 'ats/dashboard.html' },
    performance:  { label: 'Performance',   icon: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>', roles: ['owner','admin','hr','manager'], href: 'pms/index.html' },
    crm:          { label: 'CRM',           icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', roles: ['owner','admin','sales_manager','crm_manager','crm_executive'], href: 'crm/dashboard.html' },
    coldcalls:    { label: 'Cold Calls',    icon: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z"/>', roles: ['owner','admin','sales_manager','field_sales_manager','field_employee'], href: 'crm/cold-calls.html' },
    field:        { label: 'Field Sales',   icon: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>', roles: ['owner','admin','sales_manager','field_sales_manager','field_employee'], href: 'field-sales/dashboard.html' },
    erp:          { label: 'ERP',           icon: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>', roles: ['owner','admin','operations_manager','accountant'], href: 'erp/dashboard.html' },
    reports:      { label: 'Reports',       icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>', roles: ['owner','admin','hr','manager','auditor','payroll_manager','sales_manager'], href: 'reports/index.html' },
    settings:     { label: 'Settings',      icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z"/>', roles: ['owner','admin'], href: 'settings/index.html' }
  };

  const SECTIONS = [
    { title: 'Main', keys: ['dashboard'] },
    { title: 'Human Resources', keys: ['hrms', 'attendance', 'leave', 'tasks', 'payroll'] },
    { title: 'Recruitment', keys: ['recruitment', 'performance'] },
    { title: 'Sales & CRM', keys: ['crm', 'coldcalls', 'field'] },
    { title: 'Operations', keys: ['erp'] },
    { title: 'System', keys: ['reports', 'settings'] }
  ];

  function renderSidebar() {
    if (!Auth || !Auth.roles.length) return '';

    const userRoles = Auth.roles.map(r => r.slug);

    let html = `
      <div class="sidebar" id="sidebar">
        <div class="sidebar-brand">
          <svg viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="white" fill-opacity="0.15"/><path d="M10 16L15 21L22 11" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <div class="sidebar-brand-text">
            <h1>NexusHRMS</h1>
            <span>Business Platform</span>
          </div>
        </div>
        <nav class="sidebar-nav">
    `;

    SECTIONS.forEach(section => {
      const visibleKeys = section.keys.filter(key => {
        const mod = MODULES[key];
        return mod && mod.roles.some(r => userRoles.includes(r));
      });

      if (visibleKeys.length === 0) return;

      html += '<div class="sidebar-section"><div class="sidebar-section-title">' + section.title + '</div>';
      visibleKeys.forEach(key => {
        const mod = MODULES[key];
        const activeClass = isCurrentPage(mod.href) ? ' active' : '';
        html += '<a class="sidebar-link' + activeClass + '" data-page="' + key + '" href="/pages/' + mod.href + '">';
        html += '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + mod.icon + '</svg>';
        html += '<span class="sidebar-link-text">' + mod.label + '</span>';
        html += '</a>';
      });
      html += '</div>';
    });

    html += `
        </nav>
        <div class="sidebar-footer">
          <div class="sidebar-user" id="sidebarUser">
            <div class="sidebar-user-avatar" id="sidebarAvatar">U</div>
            <div class="sidebar-user-info">
              <div class="sidebar-user-name" id="sidebarUserName">Loading...</div>
              <div class="sidebar-user-role" id="sidebarUserRole">User</div>
            </div>
          </div>
        </div>
      </div>
    `;

    return html;
  }

  function renderHeader() {
    return `
      <header class="page-header">
        <div class="page-header-left">
          <button class="header-btn" id="sidebarToggle" title="Toggle sidebar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <div>
            <div class="breadcrumb" id="breadcrumb"></div>
          </div>
        </div>
        <div class="page-header-right">
          <button class="header-btn" id="searchBtn" title="Search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button>
          <button class="header-btn" id="notifBtn" title="Notifications">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
            <span class="notif-dot" id="notifDot" style="display:none"></span>
          </button>
          <div class="header-avatar" id="headerAvatar" title="Account">U</div>
          <div class="avatar-dropdown" id="avatarDropdown">
            <a href="/pages/settings/index.html">Settings</a>
            <button onclick="window.NexusHRMS.Layout.logout()">Sign out</button>
          </div>
        </div>
      </header>
    `;
  }

  function isCurrentPage(href) {
    return window.location.pathname.endsWith(href);
  }

  function updateSidebarUser() {
    const avatarEl = document.getElementById('sidebarAvatar');
    const nameEl = document.getElementById('sidebarUserName');
    const roleEl = document.getElementById('sidebarUserRole');
    const headerAvatar = document.getElementById('headerAvatar');

    if (avatarEl && Auth.profile) {
      const initials = getInitials(Auth.profile.first_name, Auth.profile.last_name);
      avatarEl.textContent = initials;
      if (headerAvatar) headerAvatar.textContent = initials;
    }

    if (nameEl && Auth.profile) {
      const fullName = `${Auth.profile.first_name || ''} ${Auth.profile.last_name || ''}`.trim();
      nameEl.textContent = fullName || Auth.profile.email || 'User';
    }

    if (roleEl && Auth.roles.length > 0) {
      roleEl.textContent = Auth.roles[0].name;
    }
  }

  function getInitials(firstName, lastName) {
    return ((firstName?.[0] || '') + (lastName?.[0] || '')).toUpperCase() || '?';
  }

  // ============ EXPORT ============
  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Sidebar = { renderSidebar, renderHeader, updateSidebarUser, MODULES };

})();
