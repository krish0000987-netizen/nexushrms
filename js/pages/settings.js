// ============================================================
// FILE: js/pages/settings.js
// Settings — Organization, Roles & Permissions, Users, Import/Export
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Layout = window.NexusHRMS?.Layout;

  let orgId = null;
  let org = null, roles = [], permissions = [], rolePerms = [], profiles = [], userRoles = [], branches = [], departments = [];
  let tab = 'org';

  async function init() {
    if (!Auth) { window.location.href = '/index.html'; return; }
    await Auth.init();
    if (!Auth.user) { window.location.href = '/index.html'; return; }
    Layout.renderShell();
    try {
      const orgRes = await API.query('organizations', { limit: 1 });
      org = orgRes?.[0] || null;
      orgId = org?.id || null;
    } catch (e) { console.error(e); }
    await load();
    Layout.wireShell();
  }

  async function load() {
    const content = document.getElementById('pageContent');
    content.innerHTML = '<div class="spinner-center"><div class="spinner"></div></div>';
    try {
      const [rRes, pRes, rpRes, prRes, urRes, bRes, dRes] = await Promise.all([
        API.query('roles', { filters: { organization_id: orgId, is_deleted: false }, limit: 100 }),
        API.query('permissions', { limit: 300 }),
        API.query('role_permissions', { limit: 500 }),
        API.query('profiles', { filters: { organization_id: orgId }, limit: 500 }),
        API.query('user_roles', { filters: { organization_id: orgId, is_active: true }, limit: 500 }),
        API.query('branches', { filters: { organization_id: orgId, is_deleted: false }, limit: 100 }),
        API.query('departments', { filters: { organization_id: orgId, is_deleted: false }, limit: 100 })
      ]);
      roles = rRes || []; permissions = pRes || []; rolePerms = rpRes || [];
      profiles = prRes || []; userRoles = urRes || []; branches = bRes || []; departments = dRes || [];
      renderShell();
      renderTab();
    } catch (e) {
      content.innerHTML = '<div class="empty-state"><h3>Error</h3><p>' + e.message + '</p></div>';
    }
  }

  function roleName(id) {
    const r = roles.find(x => x.id === id);
    return r ? r.name : '--';
  }

  function renderShell() {
    const content = document.getElementById('pageContent');
    content.innerHTML = `
      <div class="page-header">
        <div class="page-header-left"><h2>Settings</h2><div class="breadcrumb"><a href="/pages/dashboard/index.html">Home</a><span class="breadcrumb-sep">/</span><span>Settings</span></div></div>
      </div>
      <div class="tabs">
        <button class="tab-btn ${tab === 'org' ? 'active' : ''}" onclick="window.NexusHRMS.Settings.setTab('org')">Organization</button>
        <button class="tab-btn ${tab === 'roles' ? 'active' : ''}" onclick="window.NexusHRMS.Settings.setTab('roles')">Roles & Permissions</button>
        <button class="tab-btn ${tab === 'users' ? 'active' : ''}" onclick="window.NexusHRMS.Settings.setTab('users')">Users</button>
        <button class="tab-btn ${tab === 'data' ? 'active' : ''}" onclick="window.NexusHRMS.Settings.setTab('data')">Import / Export</button>
      </div>
      <div id="tabContent"></div>
    `;
  }

  function setTab(t) { tab = t; renderShell(); renderTab(); }

  function renderTab() {
    const el = document.getElementById('tabContent');
    if (tab === 'org') renderOrg(el);
    else if (tab === 'roles') renderRoles(el);
    else if (tab === 'users') renderUsers(el);
    else renderData(el);
  }

  function renderOrg(el) {
    let html = `
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3>Organization</h3></div>
          <div class="kv">
            <div class="kv-item"><span class="kv-label">Name</span><span class="kv-value">${UI.escapeHtml(org?.name || '--')}</span></div>
            <div class="kv-item"><span class="kv-label">Industry</span><span class="kv-value">${UI.escapeHtml(org?.industry || '--')}</span></div>
            <div class="kv-item"><span class="kv-label">City</span><span class="kv-value">${UI.escapeHtml(org?.city || '--')}</span></div>
            <div class="kv-item"><span class="kv-label">Country</span><span class="kv-value">${UI.escapeHtml(org?.country || '--')}</span></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Structure</h3></div>
          <div class="kv">
            <div class="kv-item"><span class="kv-label">Branches</span><span class="kv-value">${branches.length}</span></div>
            <div class="kv-item"><span class="kv-label">Departments</span><span class="kv-value">${departments.length}</span></div>
            <div class="kv-item"><span class="kv-label">Roles</span><span class="kv-value">${roles.length}</span></div>
            <div class="kv-item"><span class="kv-label">Users</span><span class="kv-value">${profiles.length}</span></div>
          </div>
        </div>
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3>Branches</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>City</th></tr></thead><tbody>
            ${branches.length === 0 ? '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No branches</td></tr>' : branches.map(b => `<tr><td>${UI.escapeHtml(b.name)}</td><td>${UI.escapeHtml(b.city || '--')}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Departments</h3></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Code</th></tr></thead><tbody>
            ${departments.length === 0 ? '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No departments</td></tr>' : departments.map(d => `<tr><td>${UI.escapeHtml(d.name)}</td><td>${UI.escapeHtml(d.code || '--')}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      </div>
    `;
    el.innerHTML = html;
  }

  function renderRoles(el) {
    let html = `
      <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
        <button class="btn btn-primary" onclick="window.NexusHRMS.Settings.addRole()">+ New Role</button>
      </div>
    `;
    html += '<div class="table-wrap"><table class="table"><thead><tr><th>Role</th><th>Slug</th><th>Description</th><th>Permissions</th><th>Status</th></tr></thead><tbody>' +
      roles.map(r => {
        const count = rolePerms.filter(rp => rp.role_id === r.id).length;
        return `<tr>
          <td><strong>${UI.escapeHtml(r.name)}</strong></td>
          <td><code>${UI.escapeHtml(r.slug)}</code></td>
          <td>${UI.escapeHtml(r.description || '--')}</td>
          <td><button class="btn btn-sm btn-secondary" onclick="window.NexusHRMS.Settings.editRolePerms('${r.id}')">${count} perms</button></td>
          <td>${r.is_active ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-gray">Inactive</span>'}</td>
        </tr>`;
      }).join('') + '</tbody></table></div>';
    el.innerHTML = html;
  }

  function addRole() {
    const formHtml = `
      <div style="display:grid;gap:14px">
        <div><label class="form-label">Role Name *</label><input class="form-input" id="roleName" placeholder="Operations Manager"></div>
        <div><label class="form-label">Slug *</label><input class="form-input" id="roleSlug" placeholder="operations_manager"></div>
        <div><label class="form-label">Description</label><textarea class="form-input" id="roleDesc" rows="2"></textarea></div>
      </div>
    `;
    UI.showModal('New Role', formHtml, {
      confirmText: 'Create',
      onConfirm: async (close) => {
        const name = document.getElementById('roleName').value.trim();
        const slug = document.getElementById('roleSlug').value.trim();
        if (!name || !slug) { UI.showToast('Error', 'Name and slug are required', 'error'); return; }
        try {
          await API.insert('roles', {
            organization_id: orgId, name, slug,
            description: document.getElementById('roleDesc').value.trim() || null,
            is_system_role: false, is_active: true
          });
          UI.showToast('Success', 'Role created', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  function editRolePerms(roleId) {
    const role = roles.find(r => r.id === roleId);
    const current = new Set(rolePerms.filter(rp => rp.role_id === roleId).map(rp => rp.permission_id));
    // Group permissions by module
    const byModule = {};
    permissions.forEach(p => { byModule[p.module] = byModule[p.module] || []; byModule[p.module].push(p); });

    let body = `<p class="muted" style="margin:0 0 8px">${UI.escapeHtml(role?.name || '')} — toggle module permissions</p>`;
    Object.entries(byModule).forEach(([module, perms]) => {
      body += `<div class="perm-group"><div class="perm-module">${UI.escapeHtml(module)}</div>`;
      perms.forEach(p => {
        body += `<label class="perm-item"><input type="checkbox" class="perm-check" data-perm="${p.id}" ${current.has(p.id) ? 'checked' : ''}> ${UI.escapeHtml(p.action)}</label>`;
      });
      body += '</div>';
    });

    UI.showModal('Role Permissions', body, {
      confirmText: 'Save',
      size: 'lg',
      onConfirm: async (close) => {
        try {
          const checked = Array.from(document.querySelectorAll('.perm-check:checked')).map(c => c.dataset.perm);
          const toRemove = Array.from(current).filter(id => !checked.includes(id));
          // Remove unchecked
          await Promise.all(toRemove.map(pid => removeRolePerm(roleId, pid)));
          // Add new
          for (const pid of checked) {
            if (!current.has(pid)) await API.insert('role_permissions', { role_id: roleId, permission_id: pid });
          }
          UI.showToast('Success', 'Permissions updated', 'success');
          close(); load();
        } catch (e) { UI.showToast('Error', e.message, 'error'); }
      }
    });
  }

  async function removeRolePerm(roleId, permissionId) {
    const client = window.NexusHRMS.getClient();
    const { error } = await client.from('role_permissions').delete().eq('role_id', roleId).eq('permission_id', permissionId);
    if (error) throw error;
  }

  function renderUsers(el) {
    let html = `
      <div class="table-wrap"><table class="table"><thead><tr><th>User</th><th>Email</th><th>Role</th><th>Status</th></tr></thead><tbody>
        ${profiles.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No users</td></tr>' : profiles.map(p => {
          const ur = userRoles.find(x => x.user_id === p.id);
          return `<tr>
            <td><strong>${UI.escapeHtml(((p.first_name || '') + ' ' + (p.last_name || '')).trim() || 'User')}</strong></td>
            <td>${UI.escapeHtml(p.email)}</td>
            <td>${ur ? UI.escapeHtml(roleName(ur.role_id)) : '<span class="badge badge-gray">No role</span>'}</td>
            <td><span class="badge badge-success">Active</span></td>
          </tr>`;
        }).join('')}
      </tbody></table></div>
    `;
    el.innerHTML = html;
  }

  // ============ IMPORT / EXPORT ============
  const ENTITIES = [
    { table: 'employees', label: 'Employees', columns: ['employee_id', 'first_name', 'last_name', 'email', 'phone'] },
    { table: 'customers', label: 'Customers', columns: ['company_name', 'industry', 'city', 'gstin'] },
    { table: 'leads', label: 'Leads', columns: ['first_name', 'last_name', 'company_name', 'email', 'phone'] },
    { table: 'candidates', label: 'Candidates', columns: ['first_name', 'last_name', 'email', 'phone'] },
    { table: 'products', label: 'Products', columns: ['name', 'sku', 'cost_price', 'selling_price'] },
    { table: 'vendors', label: 'Vendors', columns: ['company_name', 'contact_person', 'email', 'phone'] }
  ];

  function renderData(el) {
    let html = `
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3>Export Data</h3></div>
          <p class="muted">Download a CSV of any module's data. Sensitive exports are permission-controlled by RLS.</p>
          <div style="display:grid;gap:10px">
            ${ENTITIES.map(e => `<button class="btn btn-secondary" style="justify-content:flex-start" onclick="window.NexusHRMS.Settings.exportEntity('${e.table}','${e.label}','${e.columns.join(',')}')">${e.label} → CSV</button>`).join('')}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Import Data</h3></div>
          <p class="muted">Upload a CSV with matching headers. The first row must contain column names.</p>
          <div style="display:grid;gap:10px">
            <div><label class="form-label">Entity</label><select class="form-input" id="impEntity">
              ${ENTITIES.map(e => `<option value="${e.table}">${e.label}</option>`).join('')}
            </select></div>
            <div><label class="form-label">CSV File</label><input class="form-input" type="file" id="impFile" accept=".csv,text/csv"></div>
            <button class="btn btn-primary" onclick="window.NexusHRMS.Settings.importCsv()">Import CSV</button>
          </div>
        </div>
      </div>
    `;
    el.innerHTML = html;
  }

  function exportEntity(table, label, columnsCsv) {
    const columns = columnsCsv.split(',');
    API.query(table, { filters: { organization_id: orgId, is_deleted: false }, limit: 1000 }).then(rows => {
      if (!rows || rows.length === 0) { UI.showToast('Info', 'No rows to export', 'info'); return; }
      const header = columns.join(',');
      const lines = rows.map(r => columns.map(c => {
        let v = r[c];
        if (v == null) return '';
        if (typeof v === 'object') v = JSON.stringify(v);
        v = String(v).replace(/"/g, '""');
        return /[",\n]/.test(v) ? '"' + v + '"' : v;
      }).join(','));
      const csv = [header, ...lines].join('\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = label.toLowerCase() + '-export-' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      URL.revokeObjectURL(a.href);
      UI.showToast('Success', label + ' exported (' + rows.length + ' rows)', 'success');
    }).catch(e => UI.showToast('Error', e.message, 'error'));
  }

  function importCsv() {
    const table = document.getElementById('impEntity').value;
    const fileInput = document.getElementById('impFile');
    if (!fileInput.files || !fileInput.files[0]) { UI.showToast('Error', 'Choose a CSV file first', 'error'); return; }
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = async () => {
      const text = reader.result;
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length < 2) { UI.showToast('Error', 'CSV needs a header row and data', 'error'); return; }
      const header = parseCsvLine(lines[0]);
      const rows = lines.slice(1).map(parseCsvLine).filter(r => r.some(c => c.trim() !== ''));
      // Preview
      const preview = `
        <p class="muted">Importing into <strong>${table}</strong> — ${rows.length} rows detected.</p>
        <div class="table-wrap"><table class="table"><thead><tr>${header.map(h => `<th>${UI.escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>
          ${rows.slice(0, 5).map(r => `<tr>${header.map((_, i) => `<td>${UI.escapeHtml(r[i] || '')}</td>`).join('')}</tr>`).join('')}
        </tbody></table></div>
        ${rows.length > 5 ? '<p class="muted">…and ' + (rows.length - 5) + ' more rows</p>' : ''}
      `;
      UI.showModal('Confirm Import', preview, {
        confirmText: 'Import',
        onConfirm: async (close) => {
          let success = 0, failed = 0;
          for (const row of rows) {
            const record = { organization_id: orgId };
            header.forEach((h, i) => {
              const val = row[i]?.trim();
              if (val === undefined || val === '') return;
              record[h] = isNumeric(val) ? Number(val) : val;
            });
            if (Object.keys(record).length <= 1) { failed++; continue; }
            try { await API.insert(table, record); success++; }
            catch (e) { failed++; }
          }
          UI.showToast('Import Complete', success + ' imported, ' + failed + ' failed', failed ? 'warning' : 'success');
          close(); load();
        }
      });
    };
    reader.readAsText(file);
  }

  function parseCsvLine(line) {
    const result = [];
    let cur = '', inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; }
          else inQuotes = false;
        } else cur += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { result.push(cur); cur = ''; }
      else cur += ch;
    }
    result.push(cur);
    return result;
  }

  function isNumeric(v) {
    return v !== '' && !isNaN(Number(v));
  }

  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Settings = { init, load, setTab, addRole, editRolePerms, exportEntity, importCsv };

  document.addEventListener('DOMContentLoaded', init);

})();
