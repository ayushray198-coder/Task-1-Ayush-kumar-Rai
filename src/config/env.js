require('dotenv').config({ quiet: true });

const { z } = require('zod');

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  API_KEY: z.string().min(32, 'must contain at least 32 characters'),
  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_SECRET_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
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
  supabaseSecretKey:
    parsed.data.SUPABASE_SECRET_KEY || parsed.data.SUPABASE_SERVICE_ROLE_KEY || '',
  allowedOrigins: parsed.data.ALLOWED_ORIGINS
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

module.exports = env;
