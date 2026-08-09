// ============================================================
// FILE: js/components/layout.js
// Shared app shell — sidebar + header + page content,
// notifications center, global search, logout.
// Include after sidebar.js on every page.
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;
  const API = window.NexusHRMS?.API;
  const UI = window.NexusHRMS?.UI;
  const Sidebar = window.NexusHRMS?.Sidebar;

  let searchTimer = null;

  // ============================================================
  // SHELL
  // ============================================================
  function renderShell() {
    const app = document.getElementById('appLayout');
    if (!app) return;
    app.innerHTML = (Sidebar.renderSidebar() || '') +
      '<div class="main-content" id="mainContent">' +
        (Sidebar.renderHeader() || '') +
        '<div class="page-content" id="pageContent"></div>' +
      '</div>';
    setTimeout(function() { Sidebar.updateSidebarUser(); }, 100);
  }

  function wireShell() {
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    if (sidebarToggle && sidebar) {
      sidebarToggle.addEventListener('click', function() {
        sidebar.classList.toggle('collapsed');
      });
    }

    // Active link styling on navigation
    document.querySelectorAll('.sidebar-link').forEach(function(link) {
      link.addEventListener('click', function() {
        document.querySelectorAll('.sidebar-link').forEach(function(l) { l.classList.remove('active'); });
        link.classList.add('active');
      });
    });

    // Notifications
    const notifBtn = document.getElementById('notifBtn');
    if (notifBtn) {
      notifBtn.addEventListener('click', toggleNotifications);
    }

    // Search
    const searchBtn = document.getElementById('searchBtn');
    if (searchBtn) {
      searchBtn.addEventListener('click', openSearch);
    }

    // Avatar dropdown (profile / logout)
    const headerAvatar = document.getElementById('headerAvatar');
    if (headerAvatar) {
      headerAvatar.addEventListener('click', function(e) {
        e.stopPropagation();
        closeDropdowns();
        const dd = document.getElementById('avatarDropdown');
        if (dd) { dd.classList.toggle('open'); }
      });
    }

    document.addEventListener('click', closeDropdowns);
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') closeDropdowns();
    });

    // Preload notification count
    loadNotificationBadge();
  }

  // ============================================================
  // NOTIFICATIONS
  // ============================================================
  async function loadNotifications() {
    if (!Auth || !Auth.user) return [];
    try {
      return await API.query('notifications', {
        filters: { user_id: Auth.user.id, is_deleted: false },
        orderBy: { column: 'created_at', ascending: false },
        limit: 25
      }) || [];
    } catch (e) { return []; }
  }

  async function loadNotificationBadge() {
    try {
      const items = await loadNotifications();
      const unread = items.filter(function(n) { return !n.is_read; }).length;
      const dot = document.getElementById('notifDot');
      if (dot) dot.style.display = unread > 0 ? 'block' : 'none';
    } catch (e) { /* ignore */ }
  }

  async function toggleNotifications() {
    const existing = document.getElementById('notifPanel');
    if (existing) { existing.classList.toggle('open'); return; }

    const items = await loadNotifications();
    const unread = items.filter(function(n) { return !n.is_read; }).length;

    const panel = document.createElement('div');
    panel.id = 'notifPanel';
    panel.className = 'dropdown-panel notif-panel open';
    panel.innerHTML = `
      <div class="dropdown-header">
        <strong>Notifications</strong>
        <span class="badge ${unread ? 'badge-info' : 'badge-gray'}">${unread} unread</span>
      </div>
      <div class="dropdown-body">
        ${items.length === 0 ? '<div style="padding:24px;text-align:center;color:var(--text-muted)">No notifications yet</div>' : ''}
        ${items.map(function(n) {
          const icon = n.type === 'leave' ? '📋' : n.type === 'payroll' ? '💰' : n.type === 'task' ? '✅' : n.type === 'announcement' ? '📢' : n.type === 'interview' ? '🤝' : '🔔';
          return `<div class="notif-item ${n.is_read ? '' : 'unread'}" data-id="${n.id}" data-url="${UI.escapeHtml(n.action_url || '')}" style="cursor:pointer">
            <div class="notif-icon">${icon}</div>
            <div class="notif-content">
              <div class="notif-title">${UI.escapeHtml(n.title)}</div>
              <div class="notif-msg">${UI.escapeHtml(n.message || '')}</div>
              <div class="notif-time">${UI.timeAgo(n.created_at)}</div>
            </div>
          </div>`;
        }).join('')}
      </div>
    `;
    document.body.appendChild(panel);

    panel.querySelectorAll('.notif-item').forEach(function(item) {
      item.addEventListener('click', async function() {
        const id = item.getAttribute('data-id');
        const url = item.getAttribute('data-url');
        if (!item.classList.contains('unread')) {
          if (url) window.location.href = url;
          return;
        }
        item.classList.remove('unread');
        try { await API.update('notifications', id, { is_read: true, read_at: new Date().toISOString() }); } catch (e) {}
        loadNotificationBadge();
        if (url) window.location.href = url;
      });
    });
  }

  // ============================================================
  // CREATE NOTIFICATION (used by other modules)
  // ============================================================
  async function notify(userIds, type, title, message, actionUrl) {
    const ids = Array.isArray(userIds) ? userIds : [userIds];
    if (!ids.length) return;
    try {
      const client = window.NexusHRMS.getClient();
      const org = await API.query('organizations', { select: 'id', limit: 1 });
      const orgId = org?.[0]?.id;
      const rows = ids.map(function(uid) {
        return { organization_id: orgId, user_id: uid, type: type, title: title, message: message, action_url: actionUrl || null };
      });
      await client.from('notifications').insert(rows);
    } catch (e) { console.error('notify error', e); }
  }

  // ============================================================
  // GLOBAL SEARCH
  // ============================================================
  async function openSearch() {
    const existing = document.getElementById('searchModal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'searchModal';
    overlay.className = 'search-overlay';
    overlay.innerHTML = `
      <div class="search-modal">
        <div class="search-input-row">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input id="searchInputGlobal" type="text" placeholder="Search employees, candidates, customers, leads, tasks, products..." autocomplete="off">
          <button class="btn btn-sm btn-secondary" onclick="document.getElementById('searchModal').remove()">Esc</button>
        </div>
        <div class="search-results" id="searchResults"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    const input = document.getElementById('searchInputGlobal');
    input.focus();

    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) overlay.remove();
    });
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { overlay.remove(); document.removeEventListener('keydown', esc); }
    });

    input.addEventListener('input', function() {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function() { runGlobalSearch(input.value.trim()); }, 250);
    });
  }

  const SEARCH_TARGETS = [
    { key: 'employees', label: 'Employees', fields: ['first_name', 'last_name', 'email', 'employee_id'], href: '/pages/hrms/employees.html' },
    { key: 'candidates', label: 'Candidates', fields: ['first_name', 'last_name', 'email'], href: '/pages/ats/candidates.html' },
    { key: 'customers', label: 'Customers', fields: ['company_name'], href: '/pages/crm/customers.html' },
    { key: 'leads', label: 'Leads', fields: ['first_name', 'last_name', 'company_name', 'email'], href: '/pages/crm/leads.html' },
    { key: 'tasks', label: 'Tasks', fields: ['title'], href: '/pages/hrms/tasks.html' },
    { key: 'products', label: 'Products', fields: ['name', 'sku'], href: '/pages/erp/dashboard.html' }
  ];

  async function runGlobalSearch(q) {
    const resultsEl = document.getElementById('searchResults');
    if (!resultsEl) return;
    if (!q || q.length < 2) {
      resultsEl.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text-muted)">Type at least 2 characters to search across your authorized data.</div>';
      return;
    }

    resultsEl.innerHTML = '<div style="padding:24px;text-align:center"><div class="spinner" style="width:24px;height:24px;margin:0 auto"></div></div>';
    let html = '';

    for (const target of SEARCH_TARGETS) {
      try {
        const filters = {};
        // Only org-scoped tables are searched; RLS enforces visibility.
        const ors = target.fields.map(function(f) { return f + '.ilike.%' + q + '%'; }).join(',');
        const rows = await API.query(target.key, {
          filters: { is_deleted: false, 'or': { operator: 'or', operand: ors } },
          limit: 5
        }) || [];
        if (!rows.length) continue;
        html += `<div class="search-group"><div class="search-group-title">${target.label}</div>`;
        html += rows.map(function(r) {
          const name = target.fields.map(function(f) { return r[f]; }).filter(Boolean).join(' ');
          return `<a class="search-result" href="${target.href}">${UI.escapeHtml(name || r.id)}</a>`;
        }).join('');
        html += '</div>';
      } catch (e) { /* table may not be accessible — skip */ }
    }

    if (!html) {
      html = '<div style="padding:24px;text-align:center;color:var(--text-muted)">No results found for "' + UI.escapeHtml(q) + '"</div>';
    }
    resultsEl.innerHTML = html;
  }

  // ============================================================
  // LOGOUT
  // ============================================================
  async function logout() {
    try {
      if (Auth) await Auth.signOut();
    } catch (e) { /* ignore */ }
    window.location.href = '/index.html';
  }

  // ============================================================
  // HELPERS
  // ============================================================
  function closeDropdowns() {
    document.querySelectorAll('.dropdown-panel').forEach(function(p) { p.classList.remove('open'); });
    const dd = document.getElementById('avatarDropdown');
    if (dd) dd.classList.remove('open');
  }

  // ============================================================
  // EXPORT
  // ============================================================
  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Layout = {
    renderShell, wireShell,
    loadNotifications, loadNotificationBadge, toggleNotifications, notify,
    openSearch, runGlobalSearch, logout
  };

})();
