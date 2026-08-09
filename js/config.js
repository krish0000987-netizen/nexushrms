// ============================================================
// FILE: js/config.js
// Runtime configuration — loaded on EVERY page before
// supabase-client.js. Put your Supabase project credentials
// here (anon key is safe for the browser; never put the
// service-role key in frontend code).
//
//   SUPABASE_URL:  https://<project-ref>.supabase.co
//   SUPABASE_ANON_KEY: your anon/public key from
//   Supabase Dashboard → Settings → API
// ============================================================

window.SUPABASE_URL = 'https://YOUR_PROJECT_REF.supabase.co';
window.SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

// Optional AI provider config — used only by server-side code.
// Never expose AI_API_KEY in frontend JavaScript.
window.NEXUS_APP_NAME = 'NexusHRMS';
window.NEXUS_APP_VERSION = '1.0.0';
