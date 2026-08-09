// ============================================================
// FILE: js/pages/attendance.js
// Attendance page — check-in/out, attendance records
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null;
  let myEmployeeId = null;
  let attendanceRecords = [];
  let todayRecord = null;

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }

    Layout.renderShell();

    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
      myEmployeeId = await getMyEmployeeId();
    } catch (e) { console.error(e); }

    await loadAttendanceData();
    Layout.wireShell();
  }

  async function loadAttendanceData() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';

    try {
      const today = new Date().toISOString().split('T')[0];

      if (myEmployeeId) {
        const todayRes = await API.query('attendance', {
          filters: { employee_id: myEmployeeId, date: today },
          limit: 1
        });
        todayRecord = todayRes?.[0] || null;
      }

      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
      attendanceRecords = myEmployeeId ? await API.query('attendance', {
        select: '*',
        filters: { employee_id: myEmployeeId, date: { operator: 'gte', operand: monthStart } },
        orderBy: { column: 'date', ascending: false }
      }) : [];

      renderAttendancePage();
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + error.message + '</p></div>';
    }
  }

  function fmtTime(ts) {
    if (!ts) return '--';
    return new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }

  function renderAttendancePage() {
    const content = document.getElementById('pageContent');
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const today = UI.formatDate(now);
    const presentCount = attendanceRecords.filter(r => ['present', 'work_from_home', 'half_day'].includes(r.status)).length;
    const lateCount = attendanceRecords.filter(r => (r.late_minutes || 0) > 0).length;

    const checkedIn = !!todayRecord;
    const checkedOut = checkedIn && !!todayRecord.check_out_at;

    let recordsHtml = '';
    if (attendanceRecords.length > 0) {
      recordsHtml = `
        <div class="card" style="margin-top:24px">
          <div class="card-header"><div class="card-title">This Month</div><div class="card-subtitle">${attendanceRecords.length} records</div></div>
          <div class="table-container">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Late</th><th>Status</th><th>Remarks</th></tr></thead>
              <tbody>
                ${attendanceRecords.map(r => `
                  <tr>
                    <td>${UI.formatDate(r.date)}</td>
                    <td>${fmtTime(r.check_in_at)}</td>
                    <td>${fmtTime(r.check_out_at)}</td>
                    <td>${r.total_hours != null ? r.total_hours : '--'}</td>
                    <td>${(r.late_minutes || 0) > 0 ? (r.late_minutes + ' min') : '--'}</td>
                    <td>${UI.statusBadge(r.status)}</td>
                    <td>${r.remarks ? UI.escapeHtml(r.remarks) : '--'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      recordsHtml = '<div class="empty-state" style="margin-top:24px"><h3>No attendance records yet</h3><p>Start your attendance by checking in below.</p></div>';
    }

    const isAdmin = Auth.roles.some(r => ['owner','admin','hr','hr_manager','manager'].includes(r.slug));

    content.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>Attendance</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Attendance</span></div></div>
        <div class="page-header-right"><span style="font-size:0.85rem;color:var(--text-secondary)">${today}</span></div>
      </div>
      <div class="page-title">Attendance</div>
      <p class="page-subtitle">${myEmployeeId ? 'Track your daily attendance' : 'Manage team attendance'}</p>

      ${myEmployeeId ? `
        <div class="checkin-card">
          <div style="font-size:0.9rem;opacity:0.9">${checkedIn ? 'Checked in at ' + fmtTime(todayRecord.check_in_at) : 'Current time'}</div>
          <div class="checkin-time" id="liveTime">${timeStr}</div>
          <div style="margin-bottom:16px">
            ${checkedIn && !checkedOut ? '<span style="opacity:0.9">You are present today — don\'t forget to check out</span>' : checkedOut ? '<span style="opacity:0.9">Day complete · Checked out at ' + fmtTime(todayRecord.check_out_at) + '</span>' : '<span style="opacity:0.9">Click to check in</span>'}
          </div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <button class="checkin-btn" id="checkinBtn" ${checkedIn ? 'disabled' : ''} onclick="window.NexusHRMS.Attendance.checkIn()">${checkedIn ? 'Checked In' : 'Check In'}</button>
            ${checkedIn && !checkedOut ? '<button class="checkin-btn checkout" onclick="window.NexusHRMS.Attendance.checkOut()">Check Out</button>' : ''}
          </div>
        </div>

        <div class="stat-grid" style="margin-top:24px">
          <div class="stat-card"><div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div><div class="stat-info"><div class="stat-label">Present This Month</div><div class="stat-value">${presentCount}</div></div></div>
          <div class="stat-card"><div class="stat-icon yellow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div><div class="stat-info"><div class="stat-label">Late Arrivals</div><div class="stat-value">${lateCount}</div></div></div>
          <div class="stat-card"><div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/></svg></div><div class="stat-info"><div class="stat-label">Total Records</div><div class="stat-value">${attendanceRecords.length}</div></div></div>
        </div>
      ` : ''}

      ${recordsHtml}
      <div id="adminAttendanceSection"></div>
    `;

    const clock = document.getElementById('liveTime');
    if (clock) {
      setInterval(() => {
        if (document.getElementById('liveTime')) {
          document.getElementById('liveTime').textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        }
      }, 1000);
    }

    if (isAdmin && orgId) loadTeamAttendance();
  }

  async function checkIn() {
    if (!myEmployeeId) return;
    try {
      const now = new Date().toISOString();
      const today = now.split('T')[0];
      const hour = new Date().getHours();
      const minute = new Date().getMinutes();
      const lateMinutes = (hour > 10 || (hour === 10 && minute > 0)) ? (hour - 10) * 60 + minute : 0;
      const isWFH = navigator.onLine === false ? 'work_from_home' : 'present';

      const existing = await API.query('attendance', { filters: { employee_id: myEmployeeId, date: today }, limit: 1 });
      if (existing?.length) { UI.showToast('Info', 'You have already checked in today', 'warning'); loadAttendanceData(); return; }

      await API.insert('attendance', {
        employee_id: myEmployeeId,
        organization_id: orgId,
        date: today,
        check_in_at: now,
        late_minutes: lateMinutes,
        status: isWFH
      });
      UI.showToast('Success', 'Checked in successfully!', 'success');
      loadAttendanceData();
    } catch (error) {
      UI.showToast('Error', error.message, 'error');
    }
  }

  async function checkOut() {
    if (!todayRecord) return;
    try {
      const now = new Date().toISOString();
      const checkIn = new Date(todayRecord.check_in_at).getTime();
      const totalHours = Math.round(((new Date(now).getTime() - checkIn) / 3600000) * 100) / 100;
      await API.update('attendance', todayRecord.id, {
        check_out_at: now,
        total_hours: Math.max(0, totalHours)
      });
      UI.showToast('Success', 'Checked out successfully!', 'success');
      loadAttendanceData();
    } catch (error) {
      UI.showToast('Error', error.message, 'error');
    }
  }

  async function loadTeamAttendance() {
    const section = document.getElementById('adminAttendanceSection');
    if (!section) return;

    try {
      const teamAttendance = await API.query('attendance', {
        select: '*, employees(first_name, last_name, employee_id)',
        filters: { organization_id: orgId, date: new Date().toISOString().split('T')[0] },
        orderBy: { column: 'check_in_at', ascending: true }
      }) || [];

      const presentCount = teamAttendance.filter(r => ['present', 'work_from_home', 'half_day'].includes(r.status)).length;
      const totalEmployees = await API.query('employees', { filters: { organization_id: orgId, is_deleted: false, employment_status: 'active' }, count: true });

      section.innerHTML = `
        <div class="card" style="margin-top:24px">
          <div class="card-header"><div class="card-title">Team Attendance Today</div><div class="card-subtitle">${presentCount} checked in of ${totalEmployees?.count || 0} active employees</div></div>
          <div class="table-container">
            <table class="data-table">
              <thead><tr><th>Employee</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Status</th></tr></thead>
              <tbody>
                ${teamAttendance.length > 0 ? teamAttendance.map(r => {
                  const e = r.employees || {};
                  const name = ((e.first_name || '') + ' ' + (e.last_name || '')).trim();
                  return `<tr><td>${UI.escapeHtml(name || e.employee_id || r.id)}</td><td>${fmtTime(r.check_in_at)}</td><td>${fmtTime(r.check_out_at)}</td><td>${r.total_hours != null ? r.total_hours : '--'}</td><td>${UI.statusBadge(r.status)}</td></tr>`;
                }).join('') : '<tr><td colspan="5" style="text-align:center;padding:24px">No attendance records for today</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (e) {
      section.innerHTML = '';
    }
  }

  // ============================================================
  // HELPERS
  // ============================================================
  async function getMyEmployeeId() {
    if (!Auth.user) return null;
    const result = await API.query('employees', { filters: { user_id: Auth.user.id }, limit: 1 });
    return result?.[0]?.id || null;
  }

  // ============================================================
  // EXPORT
  // ============================================================
  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Attendance = { init, checkIn, checkOut };

  document.addEventListener('DOMContentLoaded', init);

})();
