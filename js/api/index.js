// ============================================================
// FILE: js/api/index.js
// API helper — all database queries go through this module
// ============================================================

(function() {
  'use strict';

  const getClient = window.NexusHRMS?.getClient;

  // ============================================================
  // GENERIC CRUD HELPERS
  // ============================================================
  async function query(table, options = {}) {
    const client = getClient();
    if (!client) throw new Error('Supabase client not initialized');

    const {
      select = '*',
      filters = {},
      orderBy = null,
      limit = null,
      offset = null,
      count = false
    } = options;

    // NOTE: select() takes (columns, { count }) — spreading the select string into
    // an object breaks supabase-js, which does (columns ?? '*').split('')
    let q = count
      ? client.from(table).select(select, { count: 'exact' })
      : client.from(table).select(select);

    // Apply filters
    Object.entries(filters).forEach(([key, value]) => {
      if (value === null) q = q.is(key, null);
      else if (value === true) q = q.not(key, 'is', null);
      else if (typeof value === 'object' && value.operator) {
        const { operator, operand } = value;
        if (operator === 'gte') q = q.gte(key, operand);
        else if (operator === 'lte') q = q.lte(key, operand);
        else if (operator === 'gt') q = q.gte(key, operand);
        else if (operator === 'lt') q = q.lt(key, operand);
        else if (operator === 'neq') q = q.neq(key, operand);
        else if (operator === 'ilike') q = q.ilike(key, operand);
        else if (operator === 'in') q = q.in(key, operand);
        else if (operator === 'or') q = q.or(operand);
        else q = q.eq(key, operand);
      } else {
        q = q.eq(key, value);
      }
    });

    if (orderBy) q = q.order(orderBy.column || 'created_at', { ascending: orderBy.ascending ?? false });
    if (limit) q = q.limit(limit);
    if (offset) q = q.range(offset, offset + limit - 1);

    const { data, error, count: totalCount } = await q;
    if (error) throw error;
    return count ? { data, count: totalCount } : data;
  }

  async function insert(table, record) {
    const client = getClient();
    if (!client) throw new Error('Supabase client not initialized');
    const { data, error } = await client.from(table).insert(record).select().single();
    if (error) throw error;
    return data;
  }

  async function update(table, id, updates, idColumn = 'id') {
    const client = getClient();
    if (!client) throw new Error('Supabase client not initialized');
    const { data, error } = await client.from(table).update(updates).eq(idColumn, id).select().single();
    if (error) throw error;
    return data;
  }

  async function remove(table, id, idColumn = 'id') {
    const client = getClient();
    if (!client) throw new Error('Supabase client not initialized');
    const { error } = await client.from(table).delete().eq(idColumn, id);
    if (error) throw error;
    return true;
  }

  async function rpc(fn, params = {}) {
    const client = getClient();
    if (!client) throw new Error('Supabase client not initialized');
    const { data, error } = await client.rpc(fn, params);
    if (error) throw error;
    return data;
  }

  async function upsert(table, record, onConflict = 'id') {
    const client = getClient();
    if (!client) throw new Error('Supabase client not initialized');
    const { data, error } = await client.from(table).upsert(record, { onConflict }).select().single();
    if (error) throw error;
    return data;
  }

  // ============================================================
  // AUTH HELPERS
  // ============================================================
  async function getCurrentUser() {
    const client = getClient();
    if (!client) return null;
    const { data: { user } } = await client.auth.getUser();
    return user;
  }

  async function getSession() {
    const client = getClient();
    if (!client) return null;
    const { data: { session } } = await client.auth.getSession();
    return session;
  }

  async function requireAuth() {
    const session = await getSession();
    if (!session) {
      window.location.href = '/index.html';
      return false;
    }
    return true;
  }

  // ============================================================
  // FILE UPLOAD
  // ============================================================
  async function uploadFile(bucket, path, file) {
    const client = getClient();
    if (!client) throw new Error('Supabase client not initialized');
    const { data, error } = await client.storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      upsert: false
    });
    if (error) throw error;

    const { data: { publicUrl } } = client.storage.from(bucket).getPublicUrl(data.path);
    return { path: data.path, url: publicUrl };
  }

  async function deleteFile(bucket, path) {
    const client = getClient();
    if (!client) throw new Error('Supabase client not initialized');
    const { error } = await client.storage.from(bucket).remove([path]);
    if (error) throw error;
    return true;
  }

  // ============================================================
  // EXPORT
  // ============================================================
  window.NexusHRMS = window.NexusHRMS || {};
  window.NexusHRMS.API = {
    query, insert, update, remove, upsert, rpc,
    getCurrentUser, getSession, requireAuth,
    uploadFile, deleteFile
  };

})();
