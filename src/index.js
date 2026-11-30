const env = require('./config/env');
const app = require('./app');

if (require.main === module) {
  app.listen(env.port, () => {
    console.log(`Leads API listening on port ${env.port}`);
  });
}

module.exports = app;
