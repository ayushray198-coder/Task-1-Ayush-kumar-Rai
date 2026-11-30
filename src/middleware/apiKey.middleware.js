const { timingSafeEqual } = require('node:crypto');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function apiKeyMiddleware(req, _res, next) {
  // API_KEY is optional for simple deployments. When omitted, the API is public.
  if (!env.apiKey) return next();

  const providedKey = req.get('x-api-key');

  if (typeof providedKey !== 'string') {
    return next(new ApiError(401, 'Invalid or missing API key'));
  }

  const provided = Buffer.from(providedKey);
  const expected = Buffer.from(env.apiKey);
  const matches = provided.length === expected.length
    && timingSafeEqual(provided, expected);

  if (!matches) return next(new ApiError(401, 'Invalid or missing API key'));
  return next();
}

module.exports = apiKeyMiddleware;
