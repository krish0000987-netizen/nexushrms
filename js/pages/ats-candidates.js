// ============================================================
// FILE: js/pages/ats-candidates.js
// Candidates — kanban pipeline, search/filter, stage moves, CRUD
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, candidates = [], filtered = [];
  let searchQ = '', stageFilter = '';

  const STAGES = ['new', 'screening', 'shortlisted', 'interview_scheduled', 'interviewed', 'selected', 'offered', 'joined', 'rejected'];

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
      candidates = await API.query('candidates', {
        filters: { organization_id: orgId, is_deleted: false },
        orderBy: { column: 'created_at', ascending: false },
        limit: 300
      }) || [];
      applyFilters();
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function applyFilters() {
    filtered = candidates.filter(c => {
      if (stageFilter && c.status !== stageFilter) return false;
      if (searchQ) {
        const q = searchQ.toLowerCase();
        const hay = ((c.first_name || '') + ' ' + (c.last_name || '') + ' ' + (c.email || '') + ' ' + (c.current_location || '') + ' ' + (c.skills || []).join(' ')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function render() {
    const content = document.getElementById('pageContent');
    const canEdit = Auth.hasPermission('ats', 'update') || Auth.hasPermission('ats', 'manage');

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Candidates</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/ats/dashboard.html">Recruitment</a><span class="breadcrumb-sep">/</span><span>Candidates</span></div></div>
        <div class="page-header-right">
          <button class="btn btn-primary" onclick="window.NexusHRMS.ATSCandidates.add()">+ Add Candidate</button>
        </div>
      </div>
      <p class="page-subtitle">${filtered.length} candidates</p>
      <div class="filter-bar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="candSearch" placeholder="Search candidates..." oninput="window.NexusHRMS.ATSCandidates.search(this.value)">
        </div>
        <select class="filter-select" onchange="window.NexusHRMS.ATSCandidates.filterStage(this.value)">
          <option value="">All Stages</option>
          ${STAGES.map(s => `<option value="${s}" ${stageFilter === s ? 'selected' : ''}>${label(s)}</option>`).join('')}
        </select>
      </div>
      <div class="kanban" id="kanban"></div>
    `;
    content.innerHTML = html;
    renderKanban();
  }

  function renderKanban() {
    const board = document.getElementById('kanban');
    if (!board) return;

    const byStage = {};
    STAGES.forEach(s => byStage[s] = []);
    filtered.forEach(c => { byStage[c.status] = byStage[c.status] || []; byStage[c.status].push(c); });

    board.innerHTML = STAGES.map(stage => {
      const items = byStage[stage] || [];
      return `
        <div class="kanban-col">
          <h4>${label(stage)} <span class="badge badge-gray">${items.length}</span></h4>
          ${items.length === 0 ? '<p style="font-size:0.8rem;color:var(--text-muted);text-align:center;padding:12px 0">Empty</p>' : items.map(c => {
            const name = ((c.first_name || '') + ' ' + (c.last_name || '')).trim() || 'Candidate';
            return `
              <div class="kanban-card" onclick="window.NexusHRMS.ATSCandidates.view('${c.id}')">
                <h5>${UI.escapeHtml(name)}</h5>
                <p>${UI.escapeHtml(c.current_location || '')}${c.total_experience_years ? ' · ' + c.total_experience_years + ' yrs' : ''}</p>
                ${(c.skills || []).length ? '<p style="color:var(--primary)">' + UI.escapeHtml(c.skills.slice(0, 3).join(', ')) + '</p>' : ''}
                ${c.status === 'rejected' && c.rejection_reason ? '<p class="text-error">' + UI.escapeHtml(c.rejection_reason) + '</p>' : ''}
              </div>`;
          }).join('')}
        </div>`;
    }).join('');
  }

  function label(stage) {
    const map = { new: 'Applied', screening: 'Screening', shortlisted: 'Shortlisted', interview_scheduled: 'Interview', interviewed: 'Interviewed', selected: 'Selected', offered: 'Offer', joined: 'Joined', rejected: 'Rejected' };
    return map[stage] || stage;
  }

  function search(q) { searchQ = q; applyFilters(); renderKanban(); }
  function filterStage(s) { stageFilter = s; applyFilters(); renderKanban(); }

  async function view(id) {
    const c = candidates.find(x => x.id === id);
    if (!c) return;
    const canEdit = Auth.hasPermission('ats', 'update') || Auth.hasPermission('ats', 'manage');
    const name = ((c.first_name || '') + ' ' + (c.last_name || '')).trim();
    const stageOptions = STAGES.map(s => `<option value="${s}" ${c.status === s ? 'selected' : ''}>${label(s)}</option>`).join('');

    const content = `
      <div style="display:grid;gap:16px">
        <div class="flex-between">
          <div>
            <h3 style="margin:0">${UI.escapeHtml(name)}</h3>
            <p style="margin:4px 0 0;color:var(--text-secondary)">${UI.escapeHtml(c.email || '')} · ${UI.escapeHtml(c.phone || '')}</p>
          </div>
          ${c.resume_url ? '<a href="' + UI.escapeHtml(c.resume_url) + '" target="_blank" class="btn btn-sm btn-secondary">View Resume</a>' : ''}
        </div>
        ${canEdit ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div><label class="form-label">Stage</label><select class="form-input" id="candStage">${stageOptions}</select></div>
          <div><label class="form-label">Rejection Reason</label><input class="form-input" id="candReject" value="${UI.escapeHtml(c.rejection_reason || '')}" placeholder="If rejecting"></div>
        </div>` : ''}
        <div class="kv">
          <div class="kv-item"><span class="kv-label">Location</span><span class="kv-value">${UI.escapeHtml(c.current_location || '--')}</span></div>
          <div class="kv-item"><span class="kv-label">Experience</span><span class="kv-value">${c.total_experience_years ?? '--'} yrs</span></div>
          <div class="kv-item"><span class="kv-label">Expected Salary</span><span class="kv-value">${UI.formatCurrency(c.expected_salary)}</span></div>
          <div class="kv-item"><span class="kv-label">Notice Period</span><span class="kv-value">${c.notice_period_days != null ? c.notice_period_days + ' days' : '--'}</span></div>
          <div class="kv-item"><span class="kv-label">Source</span><span class="kv-value">${UI.escapeHtml(c.source || '--')}</span></div>
          <div class="kv-item"><span class="kv-label">Status</span><span class="kv-value">${UI.statusBadge(c.status)}</span></div>
        </div>
        ${(c.skills || []).length ? '<div><span class="form-label">Skills</span><div class="flex">' + c.skills.map(s => '<span class="badge badge-info">' + UI.escapeHtml(s) + '</span>').join('') + '</div></div>' : ''}
        ${c.profile_summary ? '<div><span class="form-label">Summary</span><p style="font-size:0.9rem;color:var(--text-secondary)">' + UI.escapeHtml(c.profile_summary) + '</p></div>' : ''}
      </div>
    `;

    const modal = UI.showModal('Candidate', content, {
      showCancel: true,
      confirmText: canEdit ? 'Save Stage' : 'Close',
      onConfirm: async (close) => {
        if (!canEdit) { close(); return; }
        try {
          const stage = document.getElementById('candStage').value;
          const updates = { status: stage };
          if (stage === 'rejected') updates.rejection_reason = document.getElementById('candReject').value.trim() || null;
          else updates.rejection_reason = null;
          await API.update('candidates', id, updates);
          UI.showToast('Success', 'Candidate updated', 'success');
          close();
          load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function add() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">First Name *</label><input class="form-input" id="candFirst" placeholder="First name"></div>
          <div><label class="form-label">Last Name</label><input class="form-input" id="candLast" placeholder="Last name"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Email</label><input class="form-input" type="email" id="candEmail" placeholder="candidate@example.com"></div>
          <div><label class="form-label">Phone</label><input class="form-input" id="candPhone" placeholder="+91 98765 43210"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Location</label><input class="form-input" id="candLocation" placeholder="City"></div>
          <div><label class="form-label">Experience (yrs)</label><input class="form-input" type="number" id="candExp" placeholder="3"></div>
        </div>
        <div><label class="form-label">Skills (comma separated)</label><input class="form-input" id="candSkills" placeholder="React, Node.js, SQL"></div>
        <div><label class="form-label">Resume (PDF/DOC)</label><input class="form-input" type="file" id="candResume" accept=".pdf,.doc,.docx,application/pdf"></div>
        <div><label class="form-label">Summary</label><textarea class="form-input" id="candSummary" rows="3"></textarea></div>
      </div>
    `;

    UI.showModal('Add Candidate', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const first = document.getElementById('candFirst').value.trim();
        if (!first) { UI.showToast('Error', 'First name is required', 'error'); return; }
        let resumeUrl = null;
        const fileInput = document.getElementById('candResume');
        if (fileInput && fileInput.files && fileInput.files[0]) {
          try {
            const file = fileInput.files[0];
            const path = 'resumes/' + Date.now() + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
            const up = await API.uploadFile('documents', path, file);
            resumeUrl = up.url;
          } catch (e) { UI.showToast('Warning', 'Resume upload failed', 'warning'); }
        }
        try {
          await API.insert('candidates', {
            organization_id: orgId,
            first_name: first,
            last_name: document.getElementById('candLast').value.trim() || null,
            email: document.getElementById('candEmail').value.trim() || null,
            phone: document.getElementById('candPhone').value.trim() || null,
            current_location: document.getElementById('candLocation').value.trim() || null,
            total_experience_years: parseFloat(document.getElementById('candExp').value) || 0,
            skills: document.getElementById('candSkills').value.split(',').map(s => s.trim()).filter(Boolean),
            resume_url: resumeUrl,
            profile_summary: document.getElementById('candSummary').value.trim() || null,
            status: 'new',
            recruiter_id: Auth.user?.id
          });
          UI.showToast('Success', 'Candidate added', 'success');
          close();
          load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.ATSCandidates = { init, load, search, filterStage, view, add };

  document.addEventListener('DOMContentLoaded', init);

})();
