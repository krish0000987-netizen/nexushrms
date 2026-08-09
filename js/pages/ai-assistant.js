// ============================================================
// FILE: js/pages/ai-assistant.js
// AI Business Analyst — permission-aware analytics assistant
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Sidebar = window.NexusHRMS?.Sidebar;

  let orgId = null, conversations = [];

  const SUGGESTED_QUESTIONS = [
    'How many employees are present today?',
    'Which department has the highest attendance?',
    'What is our payroll cost this month?',
    'Which leads need follow-up?',
    'Show me open job requisitions',
    'Give me a management summary'
  ];

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }

    renderLayout();
    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
    } catch (e) { console.error(e); }

    renderAIPage();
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

  function renderAIPage() {
    const content = document.getElementById('pageContent');
    content.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>AI Business Analyst</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>AI Assistant</span></div></div>
      </div>
      <div class="page-title">Ask about your business</div>
      <p class="page-subtitle">I can answer questions about employees, attendance, payroll, CRM, recruitment and more.</p>

      <div class="card">
        <div class="chat-container" id="chatContainer">
          <div class="chat-messages" id="chatMessages"></div>
          <div class="chat-input-area">
            <input type="text" class="form-input" id="chatInput" placeholder="Ask me anything about your business..." onkeydown="if(event.key==='Enter')window.NexusHRMS.AI.sendMessage()">
            <button class="btn btn-primary" onclick="window.NexusHRMS.AI.sendMessage()">Send</button>
          </div>
        </div>
      </div>
    `;

    // Welcome message
    addMessage('assistant', 'Hello! I\'m your AI Business Analyst. I can help you understand your business data across HR, payroll, CRM, recruitment, and more. What would you like to know?', 'now');
  }

  async function sendMessage() {
    const input = document.getElementById('chatInput');
    const query = input.value.trim();
    if (!query) return;

    input.value = '';
    addMessage('user', query, 'now');

    // Show typing
    const messagesDiv = document.getElementById('chatMessages');
    const typingDiv = document.createElement('div');
    typingDiv.className = 'typing-indicator'; typingDiv.innerHTML = '<span></span><span></span><span></span>';
    messagesDiv.appendChild(typingDiv);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;

    // Process query
    const response = await processQuery(query);

    // Remove typing indicator
    typingDiv.remove();
    addMessage('assistant', response, 'now');

    // Log to audit
    try {
      await API.insert('ai_messages', {
        organization_id: orgId,
        user_id: Auth.user?.id,
        query: query,
        response: response,
        created_at: new Date().toISOString()
      });
    } catch (e) { console.error(e); }
  }

  function addMessage(role, text, time) {
    const messagesDiv = document.getElementById('chatMessages');
    if (!messagesDiv) return;

    const div = document.createElement('div');
    div.className = 'chat-message ' + role;
    div.innerHTML = `<div>${UI.escapeHtml(text).replace(/\n/g, '<br>')}</div><div class="msg-meta">${time === 'now' ? new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : time}</div>`;
    messagesDiv.appendChild(div);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }

  // ============================================================
  // QUERY PROCESSING — Permission-aware, structured data
  // ============================================================
  async function processQuery(query) {
    const lower = query.toLowerCase();
    const roleSlugs = Auth.roles.map(r => r.slug);

    // Attendance queries
    if (lower.includes('absent') || lower.includes('present') || lower.includes('attendance')) {
      return await getAttendanceAnalysis(roleSlugs);
    }

    // Payroll queries
    if (lower.includes('payroll') || lower.includes('salary') || lower.includes('cost')) {
      return await getPayrollAnalysis(roleSlugs);
    }

    // Lead queries
    if (lower.includes('lead') || lower.includes('follow')) {
      return await getLeadAnalysis(roleSlugs);
    }

    // Employee queries
    if (lower.includes('employee') || lower.includes('headcount') || lower.includes('workforce')) {
      return await getEmployeeAnalysis(roleSlugs);
    }

    // Job/recruitment queries
    if (lower.includes('job') || lower.includes('candidate') || lower.includes('recruit') || lower.includes('vacanc')) {
      return await getRecruitmentAnalysis(roleSlugs);
    }

    // Department queries
    if (lower.includes('department')) {
      return await getDepartmentAnalysis(roleSlugs);
    }

    // Summary / management
    if (lower.includes('summary') || lower.includes('overview') || lower.includes('management')) {
      return await getManagementSummary(roleSlugs);
    }

    // Performance queries
    if (lower.includes('performance') || lower.includes('best') || lower.includes('top')) {
      return await getPerformanceAnalysis(roleSlugs);
    }

    return "I understand you're asking about: \"" + query + "\". I can help you with questions about attendance, payroll, leads, employees, recruitment, departments, and overall business summary. Could you rephrase your question in one of these areas?";
  }

  async function getAttendanceAnalysis(roleSlugs) {
    if (!hasRoleAccess(roleSlugs, ['owner','admin','hr','manager'])) {
      return "I don't have access to attendance data for your role. Please contact your administrator.";
    }

    try {
      const today = new Date().toISOString().split('T')[0];
      const [total, present, onLeave] = await Promise.all([
        API.query('employees', { filters: { organization_id: orgId, is_deleted: false, employment_status: { operator: 'neq', operand: 'resigned' } }, count: true }),
        API.query('attendance', { filters: { organization_id: orgId, date: today, status: { operator: 'neq', operand: 'absent' } }, count: true }),
        API.query('leave_applications', { filters: { organization_id: orgId, from_date: { operator: 'lte', operand: today }, to_date: { operator: 'gte', operand: today }, status: 'approved' }, count: true })
      ]);

      const totalEmp = total?.count || 0;
      const presentCount = present?.count || 0;
      const leaveCount = onLeave?.count || 0;
      const absentCount = totalEmp - presentCount - leaveCount;
      const pct = totalEmp > 0 ? Math.round(presentCount / totalEmp * 100) : 0;

      return `**Attendance Analysis**\n\nToday's attendance across your organization:\n\n• Total Employees: ${totalEmp}\n• Present: ${presentCount} (${pct}%)\n• On Leave: ${leaveCount}\n• Absent: ${Math.max(0, absentCount)}\n\n${pct >= 90 ? 'Attendance is excellent today.' : pct >= 75 ? 'Attendance is moderate today.' : 'Attendance is below average today.'}`;
    } catch (e) {
      return "I encountered an error fetching attendance data. Please try again.";
    }
  }

  async function getPayrollAnalysis(roleSlugs) {
    if (!hasRoleAccess(roleSlugs, ['owner','admin','payroll','payroll_manager'])) {
      return "Payroll data access requires the payroll or admin role.";
    }

    try {
      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
      const runs = await API.query('payroll_runs', {
        filters: { organization_id: orgId, status: { operator: 'neq', operand: 'cancelled' }, 'payroll_periods.start_date': { operator: 'gte', operand: monthStart } },
        select: 'net_salary, gross_salary, payroll_periods(name, start_date, end_date)'
      }) || [];

      const totalCost = runs.reduce((s, r) => s + (parseFloat(r.net_salary) || 0), 0);
      const period = runs[0]?.payroll_periods;

      return `**Payroll Analysis**\n\nCurrent period payroll cost (net): ${UI.formatCurrency(totalCost)}\n\nPayroll runs this month: ${runs.length}\n\n${period ? 'Latest period: ' + period.name + ' (' + UI.formatDate(period.start_date) + ' to ' + UI.formatDate(period.end_date) + ')' : 'No payroll runs found for this month.'}\n\nNote: All payroll figures include configurable Indian statutory deductions (PF, ESI, Professional Tax, TDS).`;
    } catch (e) {
      return "I encountered an error fetching payroll data.";
    }
  }

  async function getLeadAnalysis(roleSlugs) {
    if (!hasRoleAccess(roleSlugs, ['owner','admin','sales_manager','crm_manager','crm_executive','manager'])) {
      return "Lead data access requires a sales or CRM role.";
    }

    try {
      const [totalLeads, newLeads, hotLeads] = await Promise.all([
        API.query('leads', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
        API.query('leads', { filters: { organization_id: orgId, status: 'new', is_deleted: false }, count: true }),
        API.query('leads', { filters: { organization_id: orgId, lead_score: { operator: 'gte', operand: 70 }, is_deleted: false }, count: true })
      ]);

      return `**Lead Analysis**\n\n• Total Leads: ${totalLeads?.count || 0}\n• New Leads: ${newLeads?.count || 0}\n• Hot Leads (score >= 70): ${hotLeads?.count || 0}\n\n${newLeads?.count > 0 ? 'Action: Follow up on new leads promptly for better conversion.' : 'No new leads at the moment. Consider reviewing your lead sources.'}`;
    } catch (e) {
      return "Error fetching lead data.";
    }
  }

  async function getEmployeeAnalysis(roleSlugs) {
    if (!hasRoleAccess(roleSlugs, ['owner','admin','hr','manager'])) {
      return "Employee data access requires HR or admin role.";
    }

    try {
      const [total, active, byDept] = await Promise.all([
        API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
        API.query('employees', { filters: { organization_id: orgId, employment_status: 'active', is_deleted: false }, count: true }),
        API.query('employees', {
          filters: { organization_id: orgId, is_deleted: false },
          select: 'department',
          groupBy: 'department'
        })
      ]);

      const deptBreakdown = byDept?.map(d => `• ${d.department || 'No Department'}: ${d.count}`).join('\n') || 'No department data available';

      return `**Employee Analysis**\n\n• Total Employees: ${total?.count || 0}\n• Active: ${active?.count || 0}\n• By Department:\n${deptBreakdown}`;
    } catch (e) {
      return "Error fetching employee data.";
    }
  }

  async function getRecruitmentAnalysis(roleSlugs) {
    if (!hasRoleAccess(roleSlugs, ['owner','admin','hr','recruiter'])) {
      return "Recruitment data requires HR or admin role.";
    }

    try {
      const [total, open, interview] = await Promise.all([
        API.query('candidates', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
        API.query('job_openings', { filters: { organization_id: orgId, status: 'open', is_deleted: false }, count: true }),
        API.query('interviews', { filters: { organization_id: orgId, status: 'scheduled' }, count: true })
      ]);

      return `**Recruitment Analysis**\n\n• Total Candidates: ${total?.count || 0}\n• Open Positions: ${open || 0}\n• Scheduled Interviews: ${interview?.count || 0}\n\nPipeline efficiency can be improved by reviewing time-to-hire for open positions.`;
    } catch (e) {
      return "Error fetching recruitment data.";
    }
  }

  async function getDepartmentAnalysis(roleSlugs) {
    if (!hasRoleAccess(roleSlugs, ['owner','admin','manager'])) {
      return "Department analysis requires admin role.";
    }

    try {
      const departments = await API.query('departments', { filters: { organization_id: orgId }, select: 'name, head_count' }) || [];

      if (departments.length === 0) {
        return "No department data available yet. Departments need to be configured in the admin panel.";
      }

      return `**Department Overview**\n\n${departments.map(d => '• ' + (d.name || 'Unnamed') + ': ' + (d.head_count || 0) + ' employees').join('\n')}`;
    } catch (e) {
      return "Error fetching department data.";
    }
  }

  async function getManagementSummary(roleSlugs) {
    if (!hasRoleAccess(roleSlugs, ['owner','admin'])) {
      return "Management summary requires owner or admin role.";
    }

    try {
      const today = new Date().toISOString().split('T')[0];
      const [employees, attendance, leaves, leads, customers, tasks] = await Promise.all([
        API.query('employees', { filters: { organization_id: orgId, employment_status: 'active', is_deleted: false }, count: true }),
        API.query('attendance', { filters: { organization_id: orgId, date: today, status: { operator: 'neq', operand: 'absent' } }, count: true }),
        API.query('leave_applications', { filters: { organization_id: orgId, from_date: { operator: 'lte', operand: today }, to_date: { operator: 'gte', operand: today }, status: 'approved' }, count: true }),
        API.query('leads', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
        API.query('customers', { filters: { organization_id: orgId, is_deleted: false }, count: true }),
        API.query('tasks', { filters: { organization_id: orgId, status: { operator: 'neq', operand: 'completed' }, is_deleted: false }, count: true })
      ]);

      const totalEmp = employees?.count || 0;
      const present = attendance?.count || 0;
      const onLeave = leaves?.count || 0;
      const attPct = totalEmp > 0 ? Math.round(present / totalEmp * 100) : 0;

      return `**Management Summary — ${UI.formatDate(new Date())}**\n\n**HR & Attendance**\n• Active Employees: ${totalEmp}\n• Present Today: ${present} (${attPct}%)\n• On Leave: ${onLeave}\n\n**Business**\n• Total Leads: ${leads?.count || 0}\n• Total Customers: ${customers?.count || 0}\n• Pending Tasks: ${tasks?.count || 0}\n\n**Recommendations**\n${attPct < 85 ? '• Attendance is below target. Consider reviewing leave policies.' : '• Attendance is on track.'}\n${tasks?.count > 20 ? '• High number of pending tasks. Consider workload distribution.' : ''}\n${leads?.count > 0 ? '• Review and prioritize lead follow-ups.' : '• No active leads. Consider lead generation campaigns.'}`;
    } catch (e) {
      return "Error generating management summary.";
    }
  }

  async function getPerformanceAnalysis(roleSlugs) {
    return "Performance analytics is available. The system tracks goals, KPIs, appraisals, and reviews. Contact your administrator to set up performance cycles and metrics.";
  }

  function hasRoleAccess(userRoles, allowedRoles) {
    return userRoles.some(r => allowedRoles.includes(r.slug));
  }

  function setupEventListeners() {
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    if (sidebarToggle && sidebar) sidebarToggle.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
    document.querySelectorAll('.sidebar-link').forEach(link => link.addEventListener('click', () => document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'))));
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.AI = { init, sendMessage };

  document.addEventListener('DOMContentLoaded', init);

})();
