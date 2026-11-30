const getSupabaseClient = require('../../config/supabase');

async function create(lead) {
  const { data, error } = await getSupabaseClient()
    .from('leads')
    .insert(lead)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

async function list({ status, source, page, limit }) {
  let query = getSupabaseClient()
    .from('leads')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });

  if (status) query = query.eq('status', status);
  if (source) query = query.eq('source', source);

  const offset = (page - 1) * limit;
  const { data, error, count } = await query.range(offset, offset + limit - 1);
  if (error) throw error;
  return { leads: data, total: count || 0 };
}

async function findById(id) {
  const { data, error } = await getSupabaseClient()
    .from('leads')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function patchById(id, expectedStatus, status, note) {
  const { data, error } = await getSupabaseClient().rpc('patch_lead', {
    p_lead_id: id,
    p_expected_status: expectedStatus,
    p_new_status: status || null,
    p_note: note || null,
  });

  if (error) throw error;
  return Array.isArray(data) ? data[0] || null : data;
}

module.exports = { create, list, findById, patchById };
