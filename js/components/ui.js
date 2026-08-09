// ============================================================
// FILE: js/components/ui.js
// Reusable UI component helpers
// ============================================================

(function() {
  'use strict';

  // ============ TOAST NOTIFICATIONS ============
  function showToast(title, message, type = 'info', duration = 5000) {
    const container = document.getElementById('toastContainer') || createToastContainer();
    type = type || 'info';
    const icons = {
      success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
      warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>'
    };

    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.innerHTML = '<span class="toast-icon">' + icons[type] + '</span><div class="toast-body"><div class="toast-title">' + title + '</div><div class="toast-message">' + message + '</div></div><button class="toast-close" onclick="this.parentElement.classList.add(\'removing\');setTimeout(()=>this.parentElement.remove(),300)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>';
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentElement) {
        toast.classList.add('removing');
        setTimeout(() => toast.remove(), 300);
      }
    }, duration);

    return toast;
  }

  function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
    return container;
  }

  // ============ MODAL ============
  function showModal(title, content, options = {}) {
    const { onConfirm, confirmText = 'Save', showCancel = true, size = 'md' } = options;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal modal-${size}">
        <div class="modal-header">
          <h3 class="modal-title">${title}</h3>
          <button class="modal-close" onclick="this.closest('.modal-overlay').closeModal()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="modal-body">${content}</div>
        <div class="modal-footer">
          ${showCancel ? '<button class="btn btn-secondary modal-cancel">Cancel</button>' : ''}
          <button class="btn btn-primary modal-confirm">${confirmText}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Animate in
    requestAnimationFrame(() => overlay.classList.add('active'));

    // Event handlers
    const close = () => {
      overlay.classList.remove('active');
      setTimeout(() => overlay.remove(), 300);
    };

    overlay.querySelector('.modal-close').addEventListener('click', close);
    overlay.querySelector('.modal-cancel')?.addEventListener('click', close);

    if (onConfirm) {
      overlay.querySelector('.modal-confirm').addEventListener('click', () => {
        onConfirm(close);
      });
    } else {
      overlay.querySelector('.modal-confirm').addEventListener('click', close);
    }

    // Close on backdrop click
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    // Close on Escape
    const escHandler = (e) => {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', escHandler); }
    };
    document.addEventListener('keydown', escHandler);

    return { close, overlay };
  }

  // Add closeModal to element prototype
  Element.prototype.closeModal = function() {
    this.classList.remove('active');
    setTimeout(() => this.remove(), 300);
  };

  // ============ CONFIRM DIALOG ============
  function confirm(title, message) {
    return new Promise((resolve) => {
      const result = showModal(title, `<p>${message}</p>`, {
        confirmText: 'Confirm',
        onConfirm: (close) => { close(); resolve(true); }
      });
      result.overlay.querySelector('.modal-cancel').addEventListener('click', () => {
        result.close();
        resolve(false);
      });
    });
  }

  // ============ BADGE HELPERS ============
  function statusBadge(status) {
    const map = {
      active: 'badge-success', completed: 'badge-success', approved: 'badge-success', paid: 'badge-success', won: 'badge-success', joined: 'badge-success', 'open': 'badge-info',
      pending: 'badge-warning', 'in_progress': 'badge-warning', processing: 'badge-warning', interview_scheduled: 'badge-warning', probation: 'badge-warning',
      inactive: 'badge-gray', draft: 'badge-gray', closed: 'badge-gray', cancelled: 'badge-gray', archived: 'badge-gray',
      rejected: 'badge-error', overdue: 'badge-error', lost: 'badge-error', blocked: 'badge-error'
    };
    const cls = map[status] || 'badge-gray';
    const label = status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    return `<span class="badge ${cls}">${label}</span>`;
  }

  // ============ FORMAT HELPERS ============
  function formatCurrency(amount) {
    if (amount == null) return '--';
    return '₹' + Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function formatDate(dateStr) {
    if (!dateStr) return '--';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateTime(dateStr) {
    if (!dateStr) return '--';
    const d = new Date(dateStr);
    return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function timeAgo(dateStr) {
    const seconds = Math.floor((new Date() - new Date(dateStr)) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + 'm ago';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + 'h ago';
    const days = Math.floor(hours / 24);
    if (days < 30) return days + 'd ago';
    return formatDate(dateStr);
  }

  function getInitials(firstName, lastName) {
    return ((firstName?.[0] || '') + (lastName?.[0] || '')).toUpperCase() || '?';
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ============ SKELETON LOADERS ============
  function skeletonCard() {
    return `<div class="card"><div class="skeleton" style="height:20px;width:60%;margin-bottom:12px"></div><div class="skeleton" style="height:16px;width:40%"></div></div>`;
  }

  function skeletonTable(rows = 5) {
    let html = '<div class="table-container"><table class="data-table"><thead><tr>';
    for (let i = 0; i < 5; i++) html += '<th><div class="skeleton" style="height:12px"></div></th>';
    html += '</tr></thead><tbody>';
    for (let r = 0; r < rows; r++) {
      html += '<tr>';
      for (let c = 0; c < 5; c++) html += '<td><div class="skeleton" style="height:14px"></div></td>';
      html += '</tr>';
    }
    html += '</tbody></table></div>';
    return html;
  }

  // ============ EMPTY STATE ============
  function emptyState(icon, title, message, actionText, actionCallback) {
    return `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          ${icon}
        </svg>
        <h3>${title}</h3>
        <p>${message}</p>
        ${actionText ? '<button class="btn btn-primary" onclick="' + actionCallback + '">' + actionText + '</button>' : ''}
      </div>
    `;
  }

  // ============ EXPORT ============
  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.UI = {
    showToast, showModal, confirm,
    statusBadge, formatCurrency, formatDate, formatDateTime, timeAgo, getInitials, escapeHtml,
    skeletonCard, skeletonTable, emptyState
  };

})();
