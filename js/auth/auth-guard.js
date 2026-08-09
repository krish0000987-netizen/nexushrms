// ============================================================
// FILE: js/auth/auth-guard.js
// Route protection and session management
// ============================================================

(function() {
  'use strict';

  const Auth = window.NexusHRMS?.Auth;

  async function requireAuth() {
    if (!Auth) {
      console.error('Auth module not loaded');
      window.location.href = '/index.html';
      return false;
    }

    await Auth.init();

    if (!Auth.user) {
      window.location.href = '/index.html';
      return false;
    }
    return true;
  }

  async function redirectIfAuthenticated() {
    if (!Auth) return;
    await Auth.init();
    if (Auth.user) {
      window.location.href = '/pages/dashboard/index.html';
    }
  }

  // Auto-run on pages that include this script
  document.addEventListener('DOMContentLoaded', async () => {
    const requiresAuth = document.body.hasAttribute('data-requires-auth');
    const redirectsIfAuth = document.body.hasAttribute('data-redirects-if-auth');

    if (requiresAuth) {
      const authorized = await requireAuth();
      if (!authorized) return;

      // Update UI with user info
      updateUserUI();
    }

    if (redirectsIfAuth) {
      await redirectIfAuthenticated();
    }
  });

  function updateUserUI() {
    const nameEl = document.getElementById('userName');
    const roleEl = document.getElementById('userRole');
    const avatarEl = document.getElementById('userAvatar');

    if (nameEl && Auth.profile) {
      const fullName = `${Auth.profile.first_name || ''} ${Auth.profile.last_name || ''}`.trim();
      nameEl.textContent = fullName || Auth.profile.email || 'User';
    }

    if (roleEl && Auth.roles.length > 0) {
      roleEl.textContent = Auth.roles[0].name;
    }

    if (avatarEl && Auth.profile) {
      const initials = (Auth.profile.first_name?.[0] || '') + (Auth.profile.last_name?.[0] || '');
      avatarEl.textContent = initials || 'U';
    }
  }

  // Export
  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.requireAuth = requireAuth;
  window.NexusHRMS.redirectIfAuthenticated = redirectIfAuthenticated;

})();
