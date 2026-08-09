// ============================================================
// FILE: js/pages/ats-interviews.js
// Interviews — schedule, list, status updates, feedback
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, interviews = [], candidates = [], applications = [];
  let statusFilter = '';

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
      const [ivRes, candRes, appRes] = await Promise.all([
        API.query('interviews', {
          filters: { organization_id: orgId },
          orderBy: { column: 'scheduled_at', ascending: false },
          limit: 300
        }),
        API.query('candidates', {
          filters: { organization_id: orgId, is_deleted: false },
          select: 'id,first_name,last_name,email',
          limit: 500
        }),
        API.query('applications', {
          filters: { organization_id: orgId, is_deleted: false },
          select: 'id,candidate_id,job_opening_id,stage',
          limit: 500
        })
      ]);
      interviews = ivRes || [];
      candidates = candRes || [];
      applications = appRes || [];
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function candName(id) {
    const c = candidates.find(x => x.id === id);
    return c ? ((c.first_name || '') + ' ' + (c.last_name || '')).trim() : 'Candidate';
  }

  function candEmail(id) {
    const c = candidates.find(x => x.id === id);
    return c?.email || '';
  }

  function filtered() {
    return statusFilter ? interviews.filter(i => i.status === statusFilter) : interviews;
  }

  function fmtDate(iso) {
    if (!iso) return '--';
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function render() {
    const content = document.getElementById('pageContent');
    const list = filtered();
    const canEdit = Auth.hasPermission('ats', 'update') || Auth.hasPermission('ats', 'manage');
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = list.filter(i => i.status === 'scheduled' && (i.scheduled_at || '').slice(0, 10) >= today).length;

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Interviews</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/ats/dashboard.html">Recruitment</a><span class="breadcrumb-sep">/</span><span>Interviews</span></div></div>
        <div class="page-header-right">
          ${canEdit ? '<button class="btn btn-primary" onclick="window.NexusHRMS.ATSInterviews.schedule()">+ Schedule Interview</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${list.length}</div><div class="stat-label">Total Interviews</div></div>
        <div class="stat-card"><div class="stat-value">${upcoming}</div><div class="stat-label">Upcoming</div></div>
        <div class="stat-card"><div class="stat-value">${list.filter(i => i.status === 'completed').length}</div><div class="stat-label">Completed</div></div>
        <div class="stat-card"><div class="stat-value">${list.filter(i => i.status === 'cancelled').length}</div><div class="stat-label">Cancelled</div></div>
      </div>
      <div class="filter-bar">
        <select class="filter-select" onchange="window.NexusHRMS.ATSInterviews.filterStatus(this.value)">
          <option value="">All Statuses</option>
          ${['scheduled', 'in_progress', 'completed', 'cancelled', 'no_show'].map(s => `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
        </select>
      </div>
    `;

    if (list.length === 0) {
      html += '<div class="empty-state"><h3>No interviews found</h3><p>' + (statusFilter ? 'No interviews with this status.' : 'Schedule your first interview.') + '</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="table"><thead><tr><th>Candidate</th><th>Type</th><th>Scheduled At</th><th>Status</th><th></th></tr></thead><tbody>' +
        list.map(i => `
          <tr>
            <td><strong>${UI.escapeHtml(candName(i.candidate_id))}</strong><div class="muted" style="font-size:0.8rem">${UI.escapeHtml(candEmail(i.candidate_id))}</div></td>
            <td>${UI.escapeHtml(i.interview_type || '')}${i.round_number ? ' · R' + i.round_number : ''}</td>
            <td>${fmtDate(i.scheduled_at)}</td>
            <td>${UI.statusBadge(i.status)}</td>
            <td><button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.ATSInterviews.view('${i.id}')">Details</button></td>
          </tr>`).join('') + '</tbody></table></div>';
    }

    content.innerHTML = html;
  }

  function filterStatus(s) { statusFilter = s; render(); }

  async function view(id) {
    const i = interviews.find(x => x.id === id);
    if (!i) return;
    const canEdit = Auth.hasPermission('ats', 'update') || Auth.hasPermission('ats', 'manage');
    const content = `
      <div style="display:grid;gap:14px">
        <h3 style="margin:0">${UI.escapeHtml(candName(i.candidate_id))}</h3>
        <div class="kv">
          <div class="kv-item"><span class="kv-label">Type</span><span class="kv-value">${UI.escapeHtml(i.interview_type || '--')}${i.round_number ? ' (Round ' + i.round_number + ')' : ''}</span></div>
          <div class="kv-item"><span class="kv-label">Scheduled</span><span class="kv-value">${fmtDate(i.scheduled_at)}</span></div>
          <div class="kv-item"><span class="kv-label">Duration</span><span class="kv-value">${i.duration_minutes ?? 60} min</span></div>
          <div class="kv-item"><span class="kv-label">Status</span><span class="kv-value">${UI.statusBadge(i.status)}</span></div>
          ${i.result ? `<div class="kv-item"><span class="kv-label">Result</span><span class="kv-value">${UI.escapeHtml(i.result)}</span></div>` : ''}
        </div>
        ${i.video_link ? '<div><span class="form-label">Meeting Link</span><a href="' + UI.escapeHtml(i.video_link) + '" target="_blank" class="btn btn-sm btn-secondary">Join Meeting</a></div>' : ''}
        ${i.feedback ? '<div><span class="form-label">Feedback</span><p style="font-size:0.9rem;color:var(--text-secondary)">' + UI.escapeHtml(i.feedback) + '</p></div>' : ''}
      </div>
    `;
    UI.showModal('Interview', content, {
      showCancel: canEdit,
      confirmText: canEdit ? 'Update Status' : 'Close',
      onConfirm: async (close) => {
        if (!canEdit) { close(); return; }
        const body = `
          <div style="display:grid;gap:14px">
            <div><label class="form-label">Status</label><select class="form-input" id="ivStatus">
              <option value="scheduled">Scheduled</option><option value="in_progress">In Progress</option>
              <option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="no_show">No Show</option>
            </select></div>
            <div><label class="form-label">Result</label><select class="form-input" id="ivResult">
              <option value="">-- None --</option><option value="passed">Passed</option><option value="failed">Failed</option><option value="on_hold">On Hold</option>
            </select></div>
            <div><label class="form-label">Feedback</label><textarea class="form-input" id="ivFeedback" rows="3"></textarea></div>
          </div>`;
        const m = UI.showModal('Update Interview', body, {
          confirmText: 'Save',
          onConfirm: async (c2) => {
            try {
              const updates = { status: document.getElementById('ivStatus').value };
              const result = document.getElementById('ivResult').value;
              if (result) updates.result = result;
              const fb = document.getElementById('ivFeedback').value.trim();
              if (fb) updates.feedback = fb;
              await API.update('interviews', id, updates);
              UI.showToast('Success', 'Interview updated', 'success');
              c2(); load();
            } catch (e) { UI.showToast('Error', e.message, 'error'); }
          }
        });
        close();
      }
    });
  }

  function schedule() {
    const appOptions = applications.map(a => `<option value="${a.id}">${UI.escapeHtml(candName(a.candidate_id))}</option>`).join('');
    if (!appOptions) {
      UI.showToast('Info', 'No applications yet — add candidates and applications first', 'info');
      return;
    }
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Application *</label><select class="form-input" id="ivApp">${appOptions}</select></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Type</label><select class="form-input" id="ivType">
            <option value="phone">Phone</option><option value="video">Video</option><option value="in_person">In Person</option><option value="technical">Technical</option><option value="hr">HR</option>
          </select></div>
          <div><label class="form-label">Round #</label><input class="form-input" type="number" id="ivRound" value="1"></div>
        </div>
        <div><label class="form-label">Scheduled At *</label><input class="form-input" type="datetime-local" id="ivWhen"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Duration (min)</label><input class="form-input" type="number" id="ivDur" value="60"></div>
          <div><label class="form-label">Video Link</label><input class="form-input" id="ivLink" placeholder="https://meet.example.com/xyz"></div>
        </div>
        <div><label class="form-label">Notes</label><textarea class="form-input" id="ivNotes" rows="2"></textarea></div>
      </div>
    `;
    UI.showModal('Schedule Interview', formHtml, {
      confirmText: 'Schedule',
      onConfirm: async (close) => {
        const appId = document.getElementById('ivApp').value;
        const when = document.getElementById('ivWhen').value;
        if (!appId || !when) { UI.showToast('Error', 'Application and time are required', 'error'); return; }
        const app = applications.find(a => a.id === appId);
        try {
          await API.insert('interviews', {
            organization_id: orgId,
            application_id: appId,
            candidate_id: app.candidate_id,
            job_opening_id: app.job_opening_id,
            interview_type: document.getElementById('ivType').value,
            round_number: parseInt(document.getElementById('ivRound').value) || 1,
            scheduled_at: new Date(when).toISOString(),
            duration_minutes: parseInt(document.getElementById('ivDur').value) || 60,
            video_link: document.getElementById('ivLink').value.trim() || null,
            notes: document.getElementById('ivNotes').value.trim() || null,
            status: 'scheduled'
          });
          UI.showToast('Success', 'Interview scheduled', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.ATSInterviews = { init, load, filterStatus, view, schedule };

  document.addEventListener('DOMContentLoaded', init);

})();
