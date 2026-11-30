require('dotenv').config({ quiet: true });

const { z } = require('zod');

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  API_KEY: z.string().min(32, 'must contain at least 32 characters').optional().or(z.literal('')).default(''),
  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional().default(''),
  SUPABASE_SECRET_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_JWKS_URL: z.string().url().optional().or(z.literal('')),
  ALLOWED_ORIGINS: z.string().optional().default(''),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map(({ path, message }) => `${path.join('.')}: ${message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

const env = {
  port: parsed.data.PORT,
  apiKey: parsed.data.API_KEY,
  supabaseUrl: parsed.data.SUPABASE_URL || '',
  supabasePublishableKey: parsed.data.SUPABASE_PUBLISHABLE_KEY || '',
  supabaseSecretKey:
    parsed.data.SUPABASE_SECRET_KEY || parsed.data.SUPABASE_SERVICE_ROLE_KEY || '',
  supabaseJwksUrl: parsed.data.SUPABASE_JWKS_URL || '',
  allowedOrigins: parsed.data.ALLOWED_ORIGINS
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

module.exports = env;
