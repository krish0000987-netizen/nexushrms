// ============================================================
// FILE: js/pages/recruitment.js
// ATS dashboard — pipeline, candidates, requisitions
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null, pipeline = {}, cands = [], jobs = [], interviewsToday = [];

  const PIPELINE_STAGES = [
    { key: 'new', label: 'Applied' },
    { key: 'screening', label: 'Screening' },
    { key: 'shortlisted', label: 'Shortlisted' },
    { key: 'interview_scheduled', label: 'Interview' },
    { key: 'interviewed', label: 'Interviewed' },
    { key: 'selected', label: 'Selected' },
    { key: 'offered', label: 'Offer' },
    { key: 'joined', label: 'Joined' },
    { key: 'rejected', label: 'Rejected' }
  ];

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }

    Layout.renderShell();
    try {
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      orgId = org?.[0]?.id;
    } catch (e) { console.error(e); }

    await loadRecruitmentData();
    Layout.wireShell();
  }

  async function loadRecruitmentData() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';

    try {
      const [allCands, openJobs, todayInterviews] = await Promise.all([
        API.query('candidates', { select: 'id, status', filters: { organization_id: orgId, is_deleted: false }, limit: 500 }),
        API.query('job_openings', { filters: { organization_id: orgId, status: 'open', is_deleted: false }, count: true }),
        API.query('interviews', {
          select: 'id, candidates(first_name, last_name)',
          filters: { organization_id: orgId, status: 'scheduled' },
          orderBy: { column: 'scheduled_at', ascending: true },
          limit: 10
        })
      ]);

      cands = allCands || [];
      jobs = openJobs;
      interviewsToday = todayInterviews || [];

      pipeline = {};
      cands.forEach(c => { pipeline[c.status] = (pipeline[c.status] || 0) + 1; });

      renderRecruitmentPage();
    } catch (error) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + error.message + '</p></div>';
    }
  }

  function renderRecruitmentPage() {
    const content = document.getElementById('pageContent');
    const canCreate = Auth.hasPermission('ats', 'create') || Auth.hasPermission('candidates', 'create');
    const canCreateJob = Auth.hasPermission('ats', 'create') || Auth.hasPermission('job_requisitions', 'create');

    const totalCandidates = cands.length;

    content.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>Recruitment</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Recruitment</span></div></div>
        <div class="page-header-right">
          ${canCreate ? '<button class="btn btn-primary" onclick="window.NexusHRMS.Recruitment.addCandidate()">+ Add Candidate</button>' : ''}
          ${canCreateJob ? '<button class="btn btn-secondary" onclick="window.NexusHRMS.Recruitment.addJob()">+ New Job</button>' : ''}
        </div>
      </div>

      <div class="page-title">Recruitment Overview</div>
      <p class="page-subtitle">Manage candidates and job openings</p>

      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div>
          <div class="stat-info"><div class="stat-label">Total Candidates</div><div class="stat-value">${totalCandidates}</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></div>
          <div class="stat-info"><div class="stat-label">Open Positions</div><div class="stat-value">${jobs || 0}</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/></svg></div>
          <div class="stat-info"><div class="stat-label">Scheduled Interviews</div><div class="stat-value">${interviewsToday.length}</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
          <div class="stat-info"><div class="stat-label">Hired (All Time)</div><div class="stat-value">${pipeline.joined || 0}</div></div>
        </div>
      </div>

      <!-- Pipeline -->
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Hiring Pipeline</div><div class="card-subtitle">Candidates by stage (live from database)</div></div>
        <div style="display:flex;gap:12px;overflow-x:auto;padding-bottom:8px;margin-top:16px">
          ${PIPELINE_STAGES.map(stage => {
            const count = pipeline[stage.key] || 0;
            const pct = totalCandidates > 0 ? Math.round(count / totalCandidates * 100) : 0;
            return `<div style="min-width:140px;flex:1;background:var(--bg-light);border-radius:var(--radius-md);padding:14px;text-align:center">
              <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:6px">${stage.label}</div>
              <div style="font-size:1.4rem;font-weight:700">${count}</div>
              <div class="progress" style="margin-top:8px"><div class="progress-bar" style="width:${pct}%"></div></div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <!-- Upcoming interviews -->
      ${interviewsToday.length > 0 ? `
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Upcoming Interviews</div></div>
        <div class="table-container">
          <table class="data-table">
            <thead><tr><th>Candidate</th><th>Scheduled At</th></tr></thead>
            <tbody>
              ${interviewsToday.map(i => {
                const c = i.candidates || {};
                const name = ((c.first_name || '') + ' ' + (c.last_name || '')).trim() || 'Candidate';
                return `<tr><td>${UI.escapeHtml(name)}</td><td>${UI.formatDateTime(i.scheduled_at)}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>` : ''}

      <!-- Quick actions -->
      <div class="card" style="margin-top:24px">
        <div class="card-header"><div class="card-title">Quick Actions</div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a href="/pages/ats/candidates.html" class="btn btn-primary">View Candidates</a>
          <a href="/pages/ats/jobs.html" class="btn btn-secondary">Job Openings</a>
          <a href="/pages/ats/interviews.html" class="btn btn-secondary">Interviews</a>
        </div>
      </div>
    `;
  }

  async function addCandidate() {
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
          <div><label class="form-label">Current Location</label><input class="form-input" id="candLocation" placeholder="City"></div>
          <div><label class="form-label">Total Experience (years)</label><input class="form-input" type="number" id="candExp" placeholder="3"></div>
        </div>
        <div><label class="form-label">Skills (comma separated)</label><input class="form-input" id="candSkills" placeholder="React, Node.js, SQL"></div>
        <div><label class="form-label">Source</label><select class="form-input" id="candSource"><option value="direct">Direct</option><option value="referral">Referral</option><option value="portal">Job Portal</option><option value="social_media">Social Media</option><option value="other">Other</option></select></div>
        <div><label class="form-label">Resume (PDF/DOC)</label><input class="form-input" type="file" id="candResume" accept=".pdf,.doc,.docx,application/pdf"></div>
        <div><label class="form-label">Profile Summary</label><textarea class="form-input" id="candSummary" rows="3" placeholder="Brief summary"></textarea></div>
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
          } catch (e) {
            UI.showToast('Warning', 'Resume upload failed: ' + e.message, 'warning');
          }
        }

        const skills = document.getElementById('candSkills').value.split(',').map(s => s.trim()).filter(Boolean);

        try {
          await API.insert('candidates', {
            organization_id: orgId,
            first_name: first,
            last_name: document.getElementById('candLast').value.trim() || null,
            email: document.getElementById('candEmail').value.trim() || null,
            phone: document.getElementById('candPhone').value.trim() || null,
            current_location: document.getElementById('candLocation').value.trim() || null,
            total_experience_years: parseFloat(document.getElementById('candExp').value) || 0,
            skills: skills,
            source: document.getElementById('candSource').value,
            resume_url: resumeUrl,
            profile_summary: document.getElementById('candSummary').value.trim() || null,
            status: 'new',
            recruiter_id: Auth.user?.id
          });
          UI.showToast('Success', 'Candidate added to pipeline', 'success');
          close();
          loadRecruitmentData();
        } catch (error) {
          UI.showToast('Error', error.message, 'error');
        }
      }
    });
  }

  async function addJob() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Job Title *</label><input class="form-input" id="jobTitle" placeholder="e.g. Senior Software Engineer"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Location</label><input class="form-input" id="jobLocation" placeholder="Bangalore"></div>
          <div><label class="form-label">Employment Type</label><select class="form-input" id="jobType"><option value="full_time">Full Time</option><option value="part_time">Part Time</option><option value="contract">Contract</option><option value="intern">Intern</option></select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Min Experience</label><input class="form-input" type="number" id="jobMinExp" placeholder="2"></div>
          <div><label class="form-label">Max Experience</label><input class="form-input" type="number" id="jobMaxExp" placeholder="6"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div><label class="form-label">Min Salary</label><input class="form-input" type="number" id="jobMinSal" placeholder="800000"></div>
          <div><label class="form-label">Max Salary</label><input class="form-input" type="number" id="jobMaxSal" placeholder="2000000"></div>
        </div>
        <div><label class="form-label">Required Skills (comma separated)</label><input class="form-input" id="jobSkills" placeholder="Java, Spring, SQL"></div>
        <div><label class="form-label">Description</label><textarea class="form-input" id="jobDesc" rows="3" placeholder="Role description"></textarea></div>
      </div>
    `;

    UI.showModal('Create Job Opening', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const title = document.getElementById('jobTitle').value.trim();
        if (!title) { UI.showToast('Error', 'Job title is required', 'error'); return; }

        try {
          const skills = document.getElementById('jobSkills').value.split(',').map(s => s.trim()).filter(Boolean);
          // 1. Create requisition
          const requisition = await API.insert('job_requisitions', {
            organization_id: orgId,
            title: title,
            description: document.getElementById('jobDesc').value.trim() || null,
            employment_type: document.getElementById('jobType').value,
            number_of_positions: 1,
            min_experience_years: parseFloat(document.getElementById('jobMinExp').value) || null,
            max_experience_years: parseFloat(document.getElementById('jobMaxExp').value) || null,
            min_salary: parseFloat(document.getElementById('jobMinSal').value) || null,
            max_salary: parseFloat(document.getElementById('jobMaxSal').value) || null,
            required_skills: skills,
            location: document.getElementById('jobLocation').value.trim() || null,
            status: 'open',
            requested_by: Auth.user?.id
          });

          // 2. Create opening
          const jobCode = 'JOB-' + String(Date.now()).slice(-6);
          await API.insert('job_openings', {
            organization_id: orgId,
            requisition_id: requisition.id,
            job_code: jobCode,
            title: title,
            description: document.getElementById('jobDesc').value.trim() || null,
            required_skills: skills,
            min_experience_years: parseFloat(document.getElementById('jobMinExp').value) || null,
            max_experience_years: parseFloat(document.getElementById('jobMaxExp').value) || null,
            min_salary: parseFloat(document.getElementById('jobMinSal').value) || null,
            max_salary: parseFloat(document.getElementById('jobMaxSal').value) || null,
            location: document.getElementById('jobLocation').value.trim() || null,
            employment_type: document.getElementById('jobType').value,
            status: 'open'
          });

          UI.showToast('Success', 'Job opening created (' + jobCode + ')', 'success');
          close();
          loadRecruitmentData();
        } catch (error) {
          UI.showToast('Error', error.message, 'error');
        }
      }
    });
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Recruitment = { init, addCandidate, addJob };

  document.addEventListener('DOMContentLoaded', init);

})();
