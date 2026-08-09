// ============================================================
// FILE: js/pages/field-sales.js
// Field Sales — check-in/out with location, visits, team status
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, fieldEmps = [], visits = [], employees = [], customers = [], leads = [];
  let myField = null;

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
      const [feRes, vRes, eRes, cRes, lRes] = await Promise.all([
        API.query('field_employees', { filters: { organization_id: orgId, is_deleted: false }, limit: 300 }),
        API.query('field_visits', { filters: { organization_id: orgId, is_deleted: false }, orderBy: { column: 'created_at', ascending: false }, limit: 300 }),
        API.query('employees', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,first_name,last_name,user_id,photo_url', limit: 300 }),
        API.query('customers', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,company_name,city', limit: 500 }),
        API.query('leads', { filters: { organization_id: orgId, is_deleted: false }, select: 'id,first_name,last_name,company_name,city', limit: 500 })
      ]);
      fieldEmps = feRes || [];
      visits = vRes || [];
      employees = eRes || [];
      customers = cRes || [];
      leads = lRes || [];
      myField = fieldEmps.find(f => {
        const emp = employees.find(e => e.id === f.employee_id);
        return emp && emp.user_id === Auth.user?.id;
      }) || null;
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function empName(id) {
    const e = employees.find(x => x.id === id);
    return e ? ((e.first_name || '') + ' ' + (e.last_name || '')).trim() : 'Unknown';
  }

  function fieldEmpName(f) {
    return empName(f.employee_id);
  }

  function visitEmpName(v) {
    const fe = fieldEmps.find(x => x.id === v.field_employee_id);
    return fe ? empName(fe.employee_id) : 'Unknown';
  }

  function targetName(v) {
    if (v.customer_id) {
      const c = customers.find(x => x.id === v.customer_id);
      if (c) return c.company_name;
    }
    if (v.lead_id) {
      const l = leads.find(x => x.id === v.lead_id);
      if (l) return ((l.first_name || '') + ' ' + (l.last_name || '')).trim() || l.company_name || 'Lead';
    }
    return '--';
  }

  function render() {
    const content = document.getElementById('pageContent');
    const today = new Date().toISOString().slice(0, 10);
    const todayVisits = visits.filter(v => (v.check_in_at || v.created_at || '').slice(0, 10) === today);
    const active = fieldEmps.filter(f => f.is_active);
    const checkedIn = fieldEmps.filter(f => f.last_check_in_at && (!f.last_check_out_at || f.last_check_out_at < f.last_check_in_at));
    const isFieldEmp = !!myField;

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Field Sales</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Field Sales</span></div></div>
        <div class="page-header-right">
          ${isFieldEmp ? '<button class="btn btn-primary" onclick="window.NexusHRMS.FieldSales.quickVisit()">+ Log Visit</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${active.length}</div><div class="stat-label">Field Employees</div></div>
        <div class="stat-card"><div class="stat-value">${checkedIn.length}</div><div class="stat-label">Checked In Now</div></div>
        <div class="stat-card"><div class="stat-value">${todayVisits.length}</div><div class="stat-label">Visits Today</div></div>
        <div class="stat-card"><div class="stat-value">${visits.filter(v => v.status === 'completed').length}</div><div class="stat-label">Completed Visits</div></div>
      </div>
    `;

    if (isFieldEmp) {
      const isCheckedIn = myField.last_check_in_at && (!myField.last_check_out_at || myField.last_check_out_at < myField.last_check_in_at);
      html += `
        <div class="card" style="margin-top:20px">
          <div class="card-header"><h3>My Day</h3></div>
          <div class="flex-between">
            <div>
              <p class="muted" style="margin:0">${isCheckedIn ? 'Checked in at ' + UI.formatDateTime(myField.last_check_in_at) : 'You are currently checked out'}</p>
              ${myField.current_location_name ? '<p class="muted" style="margin:4px 0 0">' + UI.escapeHtml(myField.current_location_name) + '</p>' : ''}
            </div>
            <div style="display:flex;gap:10px">
              ${isCheckedIn
                ? '<button class="btn btn-danger" onclick="window.NexusHRMS.FieldSales.checkOut()">Check Out</button>'
                : '<button class="btn btn-primary" onclick="window.NexusHRMS.FieldSales.checkIn()">Check In</button>'}
            </div>
          </div>
          <p class="muted" style="font-size:0.8rem;margin-top:12px">⚠ Location tracking is active only while you are checked in. Your location is never recorded in the background.</p>
        </div>`;
    }

    // Team table
    html += `
      <div class="card" style="margin-top:20px">
        <div class="card-header"><h3>Field Team</h3></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Employee</th><th>Status</th><th>Last Check-in</th><th>Location</th><th>Visits</th></tr></thead><tbody>
          ${fieldEmps.length === 0 ? '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No field employees configured</td></tr>' : fieldEmps.map(f => {
            const isIn = f.last_check_in_at && (!f.last_check_out_at || f.last_check_out_at < f.last_check_in_at);
            const vCount = visits.filter(v => v.field_employee_id === f.id).length;
            return `<tr>
              <td>${UI.escapeHtml(fieldEmpName(f))}</td>
              <td>${isIn ? '<span class="badge badge-success">On Field</span>' : '<span class="badge badge-gray">Off Field</span>'}</td>
              <td>${UI.formatDateTime(f.last_check_in_at)}</td>
              <td>${UI.escapeHtml(f.current_location_name || '--')}</td>
              <td>${vCount}</td>
            </tr>`;
          }).join('')}
        </tbody></table></div>
      </div>
      <div class="card" style="margin-top:20px">
        <div class="card-header"><h3>Recent Visits</h3></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Customer/Lead</th><th>Employee</th><th>Type</th><th>Status</th><th>Outcome</th><th>When</th></tr></thead><tbody>
          ${visits.slice(0, 20).length === 0 ? '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">No visits yet</td></tr>' : visits.slice(0, 20).map(v => `
            <tr>
              <td>${UI.escapeHtml(targetName(v))}</td>
              <td>${UI.escapeHtml(visitEmpName(v))}</td>
              <td>${UI.escapeHtml(v.visit_type)}</td>
              <td>${UI.statusBadge(v.status)}</td>
              <td>${UI.escapeHtml(v.outcome || '--')}</td>
              <td>${UI.timeAgo(v.check_in_at || v.created_at)}</td>
            </tr>`).join('')}
        </tbody></table></div>
      </div>
    `;

    content.innerHTML = html;
  }

  function getPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) { reject(new Error('Geolocation not supported')); return; }
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
    });
  }

  async function withLocation(fn) {
    try {
      const pos = await getPosition();
      return await fn(pos);
    } catch (e) {
      UI.showToast('Warning', 'Location unavailable — continuing without it (' + e.message + ')', 'warning');
      return await fn(null);
    }
  }

  function ensureMyField() {
    if (!myField) { UI.showToast('Error', 'Your account is not linked to a field employee record', 'error'); return null; }
    return myField;
  }

  function checkIn() {
    const f = ensureMyField();
    if (!f) return;
    withLocation(async (pos) => {
      const payload = {
        last_check_in_at: new Date().toISOString(),
        last_check_out_at: null,
        current_latitude: pos ? pos.coords.latitude : null,
        current_longitude: pos ? pos.coords.longitude : null,
        last_location_updated_at: new Date().toISOString()
      };
      try {
        await API.update('field_employees', f.id, payload);
        if (pos) {
          await API.insert('field_locations', {
            organization_id: orgId,
            field_employee_id: f.id,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy || null,
            activity_type: 'check_in'
          });
        }
        UI.showToast('Success', 'Checked in. Location tracking is now active.', 'success');
        load();
      } catch (e) { UI.showToast('Error', e.message, 'error'); }
    });
  }

  function checkOut() {
    const f = ensureMyField();
    if (!f) return;
    UI.confirm('Check Out', 'End your field day and stop location tracking?').then(ok => {
      if (!ok) return;
      withLocation(async (pos) => {
        try {
          await API.update('field_employees', f.id, {
            last_check_out_at: new Date().toISOString(),
            current_latitude: pos ? pos.coords.latitude : null,
            current_longitude: pos ? pos.coords.longitude : null,
            last_location_updated_at: new Date().toISOString()
          });
          if (pos) {
            await API.insert('field_locations', {
              organization_id: orgId,
              field_employee_id: f.id,
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy || null,
              activity_type: 'check_out'
            });
          }
          UI.showToast('Success', 'Checked out. Location tracking stopped.', 'success');
          load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      });
    });
  }

  function quickVisit() {
    const f = ensureMyField();
    if (!f) return;
    const custOptions = customers.map(c => `<option value="${c.id}">${UI.escapeHtml(c.company_name)}</option>`).join('');
    const formHtml = `
      <div style="display:grid;gap:14px">
        ${custOptions ? `<div><label class="form-label">Customer</label><select class="form-input" id="fvCust"><option value="">-- None --</option>${custOptions}</select></div>` : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Visit Type</label><select class="form-input" id="fvType">
            <option value="sales">Sales</option><option value="service">Service</option><option value="follow_up">Follow Up</option><option value="collection">Collection</option><option value="other">Other</option>
          </select></div>
          <div><label class="form-label">Purpose</label><input class="form-input" id="fvPurpose" placeholder="Product demo"></div>
        </div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="fvNotes" rows="3"></textarea></div>
      </div>
    `;
    UI.showModal('Log Field Visit', formHtml, {
      confirmText: 'Save Visit',
      onConfirm: async (close) => {
        withLocation(async (pos) => {
          try {
            const payload = {
              organization_id: orgId,
              field_employee_id: f.id,
              customer_id: document.getElementById('fvCust')?.value || null,
              visit_type: document.getElementById('fvType').value,
              visit_purpose: document.getElementById('fvPurpose').value.trim() || null,
              notes: document.getElementById('fvNotes').value.trim() || null,
              check_in_at: new Date().toISOString(),
              check_in_latitude: pos ? pos.coords.latitude : null,
              check_in_longitude: pos ? pos.coords.longitude : null,
              status: 'completed'
            };
            await API.insert('field_visits', payload);
            UI.showToast('Success', 'Visit logged', 'success');
            close(); load();
          } catch (e) { UI.showToast('Error', e.message, 'error'); }
        });
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.FieldSales = { init, load, checkIn, checkOut, quickVisit };

  document.addEventListener('DOMContentLoaded', init);

})();
