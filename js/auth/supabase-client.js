// ============================================================
// FILE: js/auth/supabase-client.js
// Supabase client initialization and auth helpers
// ============================================================

(function() {
  'use strict';

  // These will be set by the including page or config
  const SUPABASE_URL = window.SUPABASE_URL || '';
  const SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY || '';

  // Initialize Supabase client
  let supabaseClient = null;

  function getClient() {
    if (!supabaseClient && window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY) {
      supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
    return supabaseClient;
  }

  // Auth state management
  const Auth = {
    user: null,
    session: null,
    profile: null,
    roles: [],
    permissions: [],

    async init() {
      const client = getClient();
      if (!client) return;

      try {
        const { data: { session } } = await client.auth.getSession();
        this.session = session;
        this.user = session?.user || null;

        if (this.user) {
          await this.loadProfile();
          await this.loadRoles();
        }
      } catch (e) {
        console.error('Auth init error:', e);
      }
    },

    async loadProfile() {
      const client = getClient();
      if (!client || !this.user) return;

      try {
        const { data } = await client
          .from('profiles')
          .select('*')
          .eq('id', this.user.id)
          .single();
        this.profile = data;
      } catch (e) {
        console.error('Load profile error:', e);
      }
    },

    async loadRoles() {
      const client = getClient();
      if (!client || !this.user) return;

      try {
        const { data } = await client
          .from('user_roles')
          .select('role_id, roles(name, slug)')
          .eq('user_id', this.user.id)
          .eq('is_active', true);
        this.roles = data?.map(r => r.roles) || [];

        // Load permissions for all roles
        const roleIds = data?.map(r => r.role_id) || [];
        if (roleIds.length > 0) {
          const { data: perms } = await client
            .from('role_permissions')
            .select('permissions(module, action)')
            .in('role_id', roleIds);
          this.permissions = perms?.map(p => p.permissions).filter(Boolean) || [];
        }
      } catch (e) {
        console.error('Load roles error:', e);
      }
    },

    hasRole(roleSlug) {
      return this.roles.some(r => r.slug === roleSlug);
    },

    hasPermission(module, action) {
      return this.permissions.some(p => p.module === module && p.action === action);
    },

    async signIn(email, password) {
      const client = getClient();
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (!error && data) {
        this.session = data.session;
        this.user = data.user;
        await this.loadProfile();
        await this.loadRoles();
      }
      return { data, error };
    },

    async signUp(email, password, metadata = {}) {
      const client = getClient();
      const { data, error } = await client.auth.signUp({
        email, password,
        options: { data: metadata }
      });
      return { data, error };
    },

    async signOut() {
      const client = getClient();
      await client.auth.signOut();
      this.user = null;
      this.session = null;
      this.profile = null;
      this.roles = [];
      this.permissions = [];
    },

    async resetPassword(email) {
      const client = getClient();
      return await client.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/reset-password.html'
      });
    },

    onAuthChange(callback) {
      const client = getClient();
      if (client) {
        client.auth.onAuthStateChange(callback);
      }
    }
  };

  // Export to global scope
  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.Auth = Auth;
  window.NexusHRMS.getClient = getClient;
  window.NexusHRMS.supabase = () => getClient();

})();
