const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

let supabase;

function getSupabaseClient() {
  if (!env.supabaseUrl || !env.supabaseSecretKey) {
    throw new Error('Supabase credentials are not configured in the environment.');
  }

  if (!supabase) {
    supabase = createClient(env.supabaseUrl, env.supabaseSecretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  }

  return supabase;
}

module.exports = getSupabaseClient;
