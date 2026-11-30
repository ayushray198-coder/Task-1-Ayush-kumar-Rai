const env = require('./config/env');
const app = require('./app');
const getSupabaseClient = require('./config/supabase');

async function startServer() {
  try {
    const { error } = await getSupabaseClient()
      .from('leads')
      .select('id')
      .limit(1);

    if (error) throw error;

    console.log('Supabase database connected successfully.');
    return app.listen(env.port, () => {
      console.log(`Leads API listening on port ${env.port}`);
    });
  } catch (error) {
    console.error(`Failed to connect to Supabase database: ${error.message}`);
    process.exitCode = 1;
    return null;
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
