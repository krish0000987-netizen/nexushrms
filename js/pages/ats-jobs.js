// ============================================================
// FILE: js/pages/ats-jobs.js
// Job Openings + Requisitions — CRUD, status management
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, openings = [], requisitions = [];
  let searchQ = '', statusFilter = '';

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
      const [openingsRes, reqsRes] = await Promise.all([
        API.query('job_openings', {
          filters: { organization_id: orgId, is_deleted: false },
          orderBy: { column: 'created_at', ascending: false },
          limit: 200
        }),
        API.query('job_requisitions', {
          filters: { organization_id: orgId, is_deleted: false },
          orderBy: { column: 'created_at', ascending: false },
          limit: 200
        })
      ]);
      openings = openingsRes || [];
      requisitions = reqsRes || [];
      render();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function filtered() {
    return openings.filter(o => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (searchQ) {
        const q = searchQ.toLowerCase();
        const hay = ((o.title || '') + ' ' + (o.job_code || '') + ' ' + (o.location || '') + ' ' + (o.required_skills || []).join(' ')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function render() {
    const content = document.getElementById('pageContent');
    const list = filtered();
    const canEdit = Auth.hasPermission('ats', 'update') || Auth.hasPermission('ats', 'manage');

    let html = `
      <div class="page-header">
        <div class="page-header-left"><h2>Job Openings</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><a href="/pages/ats/dashboard.html">Recruitment</a><span class="breadcrumb-sep">/</span><span>Jobs</span></div></div>
        <div class="page-header-right">
          ${canEdit ? '<button class="btn btn-primary" onclick="window.NexusHRMS.ATSJobs.add()">+ New Job</button>' : ''}
        </div>
      </div>
      <div class="stat-grid stat-grid-4">
        <div class="stat-card"><div class="stat-value">${openings.filter(o => o.status === 'open').length}</div><div class="stat-label">Open Jobs</div></div>
        <div class="stat-card"><div class="stat-value">${openings.filter(o => o.status === 'paused').length}</div><div class="stat-label">Paused</div></div>
        <div class="stat-card"><div class="stat-value">${openings.filter(o => o.status === 'closed').length}</div><div class="stat-label">Closed</div></div>
        <div class="stat-card"><div class="stat-value">${requisitions.length}</div><div class="stat-label">Requisitions</div></div>
      </div>
      <div class="filter-bar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="jobSearch" placeholder="Search jobs..." oninput="window.NexusHRMS.ATSJobs.search(this.value)">
        </div>
        <select class="filter-select" onchange="window.NexusHRMS.ATSJobs.filterStatus(this.value)">
          <option value="">All Statuses</option>
          <option value="open" ${statusFilter === 'open' ? 'selected' : ''}>Open</option>
          <option value="paused" ${statusFilter === 'paused' ? 'selected' : ''}>Paused</option>
          <option value="closed" ${statusFilter === 'closed' ? 'selected' : ''}>Closed</option>
        </select>
      </div>
    `;

    if (list.length === 0) {
      html += '<div class="empty-state"><h3>No jobs found</h3><p>' + (searchQ || statusFilter ? 'Try adjusting your filters.' : 'Create your first job opening to start hiring.') + '</p></div>';
    } else {
      html += '<div class="card-list">' + list.map(o => `
        <div class="card-list-item" onclick="window.NexusHRMS.ATSJobs.view('${o.id}')">
          <div style="flex:1;min-width:0">
            <div class="flex-between">
              <h4 style="margin:0">${UI.escapeHtml(o.title)}</h4>
              ${UI.statusBadge(o.status)}
            </div>
            <p class="muted" style="margin:4px 0">${UI.escapeHtml(o.job_code)}${o.location ? ' · ' + UI.escapeHtml(o.location) : ''} · ${UI.escapeHtml(o.employment_type || 'full_time')}</p>
            <p style="margin:6px 0 0;font-size:0.85rem">${o.application_count ?? 0} applications · ${o.min_experience_years ?? 0}-${o.max_experience_years ?? '∞'} yrs${o.min_salary ? ' · ₹' + UI.formatCurrency(o.min_salary) + ' - ₹' + UI.formatCurrency(o.max_salary) : ''}</p>
          </div>
        </div>`).join('') + '</div>';
    }

    html += `<div class="card" style="margin-top:20px">
      <div class="card-header"><h3>Requisitions</h3></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Title</th><th>Positions</th><th>Filled</th><th>Status</th></tr></thead><tbody>
        ${requisitions.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No requisitions yet</td></tr>' : requisitions.map(r => `<tr><td>${UI.escapeHtml(r.title)}</td><td>${r.number_of_positions ?? 1}</td><td>${r.filled_positions ?? 0}</td><td>${UI.statusBadge(r.status)}</td></tr>`).join('')}
      </tbody></table></div>
    </div>`;

    content.innerHTML = html;
  }

  function search(q) { searchQ = q; render(); }
  function filterStatus(s) { statusFilter = s; render(); }

  async function view(id) {
    const o = openings.find(x => x.id === id);
    if (!o) return;
    const canEdit = Auth.hasPermission('ats', 'update') || Auth.hasPermission('ats', 'manage');
    const content = `
      <div style="display:grid;gap:14px">
        <div class="kv">
          <div class="kv-item"><span class="kv-label">Job Code</span><span class="kv-value">${UI.escapeHtml(o.job_code)}</span></div>
          <div class="kv-item"><span class="kv-label">Location</span><span class="kv-value">${UI.escapeHtml(o.location || '--')}</span></div>
          <div class="kv-item"><span class="kv-label">Type</span><span class="kv-value">${UI.escapeHtml(o.employment_type || 'full_time')}</span></div>
          <div class="kv-item"><span class="kv-label">Experience</span><span class="kv-value">${o.min_experience_years ?? 0} - ${o.max_experience_years ?? '∞'} yrs</span></div>
          <div class="kv-item"><span class="kv-label">Salary Range</span><span class="kv-value">₹${UI.formatCurrency(o.min_salary)} - ₹${UI.formatCurrency(o.max_salary)}</span></div>
          <div class="kv-item"><span class="kv-label">Applications</span><span class="kv-value">${o.application_count ?? 0}</span></div>
        </div>
        ${o.description ? '<div><span class="form-label">Description</span><p style="font-size:0.9rem;color:var(--text-secondary)">' + UI.escapeHtml(o.description) + '</p></div>' : ''}
        ${(o.required_skills || []).length ? '<div><span class="form-label">Required Skills</span><div class="flex">' + o.required_skills.map(s => '<span class="badge badge-info">' + UI.escapeHtml(s) + '</span>').join('') + '</div></div>' : ''}
      </div>
    `;
    const modal = UI.showModal('Job Opening', content, {
      showCancel: true,
      confirmText: canEdit ? 'Change Status' : 'Close',
      onConfirm: async (close) => {
        if (!canEdit) { close(); return; }
        const body = `
          <select class="form-input" id="jobStatus">
            <option value="open" ${o.status === 'open' ? 'selected' : ''}>Open</option>
            <option value="paused" ${o.status === 'paused' ? 'selected' : ''}>Paused</option>
            <option value="closed" ${o.status === 'closed' ? 'selected' : ''}>Closed</option>
          </select>`;
        const m = UI.showModal('Update Status', body, {
          confirmText: 'Save',
          onConfirm: async (c2) => {
            try {
              await API.update('job_openings', id, { status: document.getElementById('jobStatus').value });
              UI.showToast('Success', 'Job updated', 'success');
              c2(); load();
            } catch (e) { UI.showToast('Error', e.message, 'error'); }
          }
        });
        close();
      }
    });
  }

  function add() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Job Code *</label><input class="form-input" id="jobCode" placeholder="JOB-001"></div>
          <div><label class="form-label">Title *</label><input class="form-input" id="jobTitle" placeholder="Senior Developer"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Location</label><input class="form-input" id="jobLocation" placeholder="Bengaluru"></div>
          <div><label class="form-label">Employment Type</label><select class="form-input" id="jobType"><option value="full_time">Full Time</option><option value="part_time">Part Time</option><option value="contract">Contract</option><option value="internship">Internship</option></select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px">
          <div><label class="form-label">Min Exp</label><input class="form-input" type="number" id="jobMinExp" placeholder="0"></div>
          <div><label class="form-label">Max Exp</label><input class="form-input" type="number" id="jobMaxExp" placeholder="5"></div>
          <div><label class="form-label">Positions</label><input class="form-input" type="number" id="jobCount" value="1"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Min Salary</label><input class="form-input" type="number" id="jobMinSal" placeholder="500000"></div>
          <div><label class="form-label">Max Salary</label><input class="form-input" type="number" id="jobMaxSal" placeholder="1200000"></div>
        </div>
        <div><label class="form-label">Required Skills (comma separated)</label><input class="form-input" id="jobSkills" placeholder="React, Node.js, SQL"></div>
        <div><label class="form-label">Description</label><textarea class="form-input" id="jobDesc" rows="3"></textarea></div>
      </div>
    `;

    UI.showModal('New Job Opening', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const code = document.getElementById('jobCode').value.trim();
        const title = document.getElementById('jobTitle').value.trim();
        if (!code || !title) { UI.showToast('Error', 'Code and Title are required', 'error'); return; }
        try {
          const req = await API.insert('job_requisitions', {
            organization_id: orgId, title, status: 'approved',
            number_of_positions: parseInt(document.getElementById('jobCount').value) || 1
          });
          await API.insert('job_openings', {
            organization_id: orgId,
            requisition_id: req.id,
            job_code: code,
            title,
            location: document.getElementById('jobLocation').value.trim() || null,
            employment_type: document.getElementById('jobType').value,
            min_experience_years: parseFloat(document.getElementById('jobMinExp').value) || null,
            max_experience_years: parseFloat(document.getElementById('jobMaxExp').value) || null,
            min_salary: parseFloat(document.getElementById('jobMinSal').value) || null,
            max_salary: parseFloat(document.getElementById('jobMaxSal').value) || null,
            required_skills: document.getElementById('jobSkills').value.split(',').map(s => s.trim()).filter(Boolean),
            description: document.getElementById('jobDesc').value.trim() || null,
            status: 'open'
          });
          UI.showToast('Success', 'Job created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.ATSJobs = { init, load, search, filterStatus, view, add };

  document.addEventListener('DOMContentLoaded', init);

})();
