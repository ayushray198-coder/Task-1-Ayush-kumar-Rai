const cors = require('cors');
const express = require('express');
const env = require('./config/env');
const apiKeyMiddleware = require('./middleware/apiKey.middleware');
const notFound = require('./middleware/notFound.middleware');
const errorHandler = require('./middleware/errorHandler.middleware');
const { sendSuccess } = require('./utils/ApiResponse');
const leadsRoutes = require('./modules/leads/leads.routes');

const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: env.allowedOrigins.length ? env.allowedOrigins : false }));
app.use(apiKeyMiddleware);
app.use(express.json({ limit: '16kb' }));

app.get('/', (_req, res) => {
  sendSuccess(res, 'Leads API is running', { status: 'ok' });
});

app.get('/health', (_req, res) => {
  sendSuccess(res, 'Health check passed', { status: 'ok' });
});

app.use('/api/leads', leadsRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
